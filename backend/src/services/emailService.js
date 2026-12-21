import mongoose from 'mongoose';
import { Email, MAX_BODY, hashBody } from '../models/Email.js';
import { EmailClassification } from '../models/EmailClassification.js';
import { EmailThread } from '../models/EmailThread.js';
import { ApiError } from '../utils/ApiError.js';
import { getAuthorizedClient, markRevoked } from './gmail/accountService.js';
import { gmailClient } from './gmail/gmailApi.js';
import { buildRaw } from '../utils/mime.js';
import { mapLimit } from '../utils/async.js';
import { parseAddress, parseAddressList, parseFull, headerMap } from '../utils/gmailParse.js';

async function translate(err, account) {
  if (err instanceof ApiError) return err;
  const text = `${err?.message || ''} ${JSON.stringify(err?.response?.data?.error || '')}`;
  if (text.includes('invalid_grant')) {
    await markRevoked(account._id);
    return new ApiError(409, 'Gmail access was revoked; please reconnect your account');
  }
  if (err?.code === 401) return new ApiError(409, 'Gmail authorization failed; please reconnect your account');
  if (err?.code === 404) return ApiError.notFound('Message not found in Gmail');
  if (err?.code === 429 || (err?.code === 403 && /rate|quota/i.test(text))) return new ApiError(429, 'Gmail rate limit reached, try again shortly');
  return new ApiError(502, 'Gmail request failed');
}

async function withGmail(userId, accountId, fn) {
  const { auth, account } = await getAuthorizedClient(userId, accountId);
  try { return await fn(gmailClient(auth), account); }
  catch (err) { throw await translate(err, account); }
}

async function getOwned(userId, id, select = '') {
  const email = await Email.findOne({ _id: id, user: userId }).select(select);
  if (!email) throw ApiError.notFound('Email not found');
  return email;
}

const toDoc = (m, userId, accountId) => {
  const h = headerMap(m.payload);
  const labels = m.labelIds || [];
  return {
    user: userId, account: accountId, gmailId: m.id, threadId: m.threadId,
    from: parseAddress(h.from), to: parseAddressList(h.to), cc: parseAddressList(h.cc),
    subject: (h.subject || '(no subject)').slice(0, 1000), snippet: (m.snippet || '').slice(0, 500),
    labels, isRead: !labels.includes('UNREAD'), isArchived: !labels.includes('INBOX'),
    receivedAt: new Date(Number(m.internalDate)), messageIdHeader: h['message-id'],
  };
};

const META = ['From', 'To', 'Cc', 'Subject', 'Message-ID'];

async function insertMetadata(gmail, userId, account, ids) {
  const known = new Set((await Email.find({ user: userId, gmailId: { $in: ids } }).select('gmailId')).map((e) => e.gmailId));
  const fresh = ids.filter((id) => !known.has(id));
  const msgs = await mapLimit(fresh, 5, async (id) =>
    (await gmail.users.messages.get({ userId: 'me', id, format: 'metadata', metadataHeaders: META })).data);
  if (msgs.length) {
    await Email.bulkWrite(msgs.map((m) => {
      const doc = toDoc(m, userId, account._id);
      return { updateOne: { filter: { user: userId, gmailId: doc.gmailId }, update: { $setOnInsert: doc }, upsert: true } };
    }));
  }
  const rows = await Email.find({ user: userId, gmailId: { $in: fresh } }).select('_id');
  return rows.map((e) => e.id);
}

async function listSync(gmail, userId, account, { max, pageToken }) {
  if (!account.historyId) account.historyId = (await gmail.users.getProfile({ userId: 'me' })).data.historyId; // capture before listing: no gap
  const { data } = await gmail.users.messages.list({ userId: 'me', labelIds: ['INBOX'], maxResults: max, pageToken });
  const ids = (data.messages || []).map((m) => m.id);
  const newEmailIds = await insertMetadata(gmail, userId, account, ids);
  return { fetched: newEmailIds.length, newEmailIds, updated: 0, nextPageToken: data.nextPageToken || null, mode: 'list' };
}

// Incremental sync through Gmail history: new inbox mail + label changes (read/unread/archive) made outside this app.
async function historySync(gmail, userId, account) {
  const newIds = new Set();
  let updated = 0, pageToken, latest, pages = 0;
  do {
    const { data } = await gmail.users.history.list({ userId: 'me', startHistoryId: account.historyId, pageToken, historyTypes: ['messageAdded', 'labelAdded', 'labelRemoved'] });
    latest = data.historyId || latest;
    for (const h of data.history || []) {
      for (const a of h.messagesAdded || []) if ((a.message.labelIds || []).includes('INBOX')) newIds.add(a.message.id);
      for (const ev of [...(h.labelsAdded || []), ...(h.labelsRemoved || [])]) {
        const labels = ev.message.labelIds || [];
        const r = await Email.updateOne({ user: userId, gmailId: ev.message.id },
          { $set: { labels, isRead: !labels.includes('UNREAD'), isArchived: !labels.includes('INBOX') } });
        updated += r.modifiedCount;
        if (r.matchedCount === 0 && labels.includes('INBOX')) newIds.add(ev.message.id); // e.g. moved into the inbox
      }
    }
    pageToken = data.nextPageToken;
  } while (pageToken && ++pages < 20);
  if (pageToken) throw new ApiError(502, 'Too many mailbox changes to sync at once; retry'); // historyId is not advanced
  const newEmailIds = await insertMetadata(gmail, userId, account, [...newIds]);
  if (latest) account.historyId = latest;
  return { fetched: newEmailIds.length, newEmailIds, updated, nextPageToken: null, mode: 'history' };
}

// Incremental after the first run; `full` (or a pageToken) forces a list-based sync of the newest inbox messages.
export async function sync(userId, { accountId, max = 50, pageToken, full = false } = {}) {
  return withGmail(userId, accountId, async (gmail, account) => {
    let result;
    if (account.historyId && !full && !pageToken) {
      try { result = await historySync(gmail, userId, account); }
      catch (err) { if (err?.code === 404) account.historyId = undefined; else throw err; } // history expired
    }
    result ||= await listSync(gmail, userId, account, { max, pageToken });
    account.lastSyncAt = new Date();
    await account.save();
    return result;
  });
}

export async function hasReplied(userId, email) {
  return withGmail(userId, email.account, async (gmail) => {
    const { data } = await gmail.users.threads.get({ userId: 'me', id: email.threadId, format: 'minimal' });
    return (data.messages || []).some((m) => (m.labelIds || []).includes('SENT') && Number(m.internalDate) > email.receivedAt.getTime());
  });
}

const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Adds each email's AI classification (or null) so the UI can show category / priority without extra calls.
async function attachClassifications(items, userId) {
  const cls = await EmailClassification.find({ user: userId, email: { $in: items.map((i) => i._id) } });
  const byEmail = new Map(cls.map((c) => [String(c.email), c]));
  return items.map((i) => ({ ...(i.toObject?.() ?? i), classification: byEmail.get(String(i._id)) || null }));
}

export async function list(userId, q) {
  const filter = { user: new mongoose.Types.ObjectId(userId) };
  if (q.accountId) filter.account = new mongoose.Types.ObjectId(q.accountId);
  if (q.folder === 'inbox') filter.isArchived = false;
  if (q.folder === 'archived') filter.isArchived = true;
  if (q.unread) filter.isRead = false;
  if (q.from) filter['from.email'] = q.from;
  if (q.awaitingReply) filter.awaitingReply = true;
  if (q.search) {
    const rx = new RegExp(escapeRx(q.search), 'i');
    filter.$or = [{ subject: rx }, { 'from.email': rx }, { 'from.name': rx }, { snippet: rx }];
  }
  const skip = (q.page - 1) * q.limit;
  const paginate = (total) => ({ page: q.page, limit: q.limit, total, pages: Math.ceil(total / q.limit) });

  const cm = {};
  if (q.important) cm['classification.isImportant'] = true;
  if (q.urgent) cm['classification.isUrgent'] = true;
  if (q.category) cm['classification.category'] = q.category;
  const filtersByClass = Object.keys(cm).length > 0;

  if (!filtersByClass && q.sort !== 'priority') {
    const [docs, total] = await Promise.all([
      Email.find(filter).sort({ receivedAt: q.sort === 'oldest' ? 1 : -1 }).skip(skip).limit(q.limit),
      Email.countDocuments(filter),
    ]);
    return { items: await attachClassifications(docs, userId), pagination: paginate(total) };
  }
  const sort = q.sort === 'priority' ? { 'classification.priority': -1, receivedAt: -1 } : { receivedAt: q.sort === 'oldest' ? 1 : -1 };
  const [r] = await Email.aggregate([
    { $match: filter },
    { $lookup: { from: EmailClassification.collection.name, localField: '_id', foreignField: 'email', as: 'classification' } },
    { $unwind: { path: '$classification', preserveNullAndEmptyArrays: !filtersByClass } },
    ...(filtersByClass ? [{ $match: cm }] : []),
    { $facet: {
      items: [{ $sort: sort }, { $skip: skip }, { $limit: q.limit }, { $project: { bodyText: 0, references: 0, analysis: 0 } }],
      total: [{ $count: 'n' }],
    } },
  ]);
  return { items: r.items.map((i) => ({ ...i, classification: i.classification || null })), pagination: paginate(r.total[0]?.n || 0) };
}

// Fetches the full message once and caches plain text + attachment metadata.
async function ensureFull(gmail, email) {
  if (email.bodyFetchedAt && email.bodyText !== undefined) return email;
  const { data } = await gmail.users.messages.get({ userId: 'me', id: email.gmailId, format: 'full' });
  const p = parseFull(data);
  const text = p.text.slice(0, MAX_BODY);
  Object.assign(email, {
    bodyText: text, bodyHash: hashBody(text), bodyFetchedAt: new Date(), attachments: p.attachments,
    to: p.to, cc: p.cc, replyTo: p.replyTo, messageIdHeader: p.messageIdHeader || email.messageIdHeader,
    inReplyTo: p.inReplyTo, references: p.references,
  });
  await email.save();
  return email;
}

export async function getDetail(userId, id) {
  const email = await getOwned(userId, id, '+bodyText');
  // Cached body: no Gmail call (works offline and after the account was revoked)
  if (!(email.bodyFetchedAt && email.bodyText !== undefined)) await withGmail(userId, email.account, (gmail) => ensureFull(gmail, email));
  return email;
}

export async function getDetailWithClassification(userId, id) {
  const email = await getDetail(userId, id);
  const classification = await EmailClassification.findOne({ user: userId, email: email._id });
  return { email, classification };
}

export async function getThread(userId, id) {
  const email = await getOwned(userId, id);
  return withGmail(userId, email.account, async (gmail) => {
    const { data } = await gmail.users.threads.get({ userId: 'me', id: email.threadId, format: 'full' });
    const messages = (data.messages || []).map((m) => {
      const p = parseFull(m);
      return { gmailId: p.gmailId, from: p.from, to: p.to, date: p.date, subject: p.subject, text: p.text.slice(0, 5000), attachments: p.attachments };
    });
    const last = messages.at(-1);
    await EmailThread.updateOne(
      { user: userId, gmailThreadId: email.threadId },
      { $set: {
        account: email.account, subject: messages[0]?.subject, messageCount: messages.length, lastMessageAt: last?.date,
        snippet: data.messages?.at(-1)?.snippet, participants: [...new Set(messages.flatMap((m) => [m.from.email, ...m.to.map((t) => t.email)]))],
      } },
      { upsert: true }
    );
    return { threadId: email.threadId, messages };
  });
}

// Searches the user's own mailbox through Gmail's query syntax and caches result metadata.
export async function search(userId, { q, accountId, limit = 20, pageToken }) {
  return withGmail(userId, accountId, async (gmail, account) => {
    const { data } = await gmail.users.messages.list({ userId: 'me', q, maxResults: limit, pageToken });
    const ids = (data.messages || []).map((m) => m.id);
    const have = new Map((await Email.find({ user: userId, gmailId: { $in: ids } })).map((e) => [e.gmailId, e]));
    const missing = ids.filter((i) => !have.has(i));
    const msgs = await mapLimit(missing, 5, async (id) =>
      (await gmail.users.messages.get({ userId: 'me', id, format: 'metadata', metadataHeaders: META })).data);
    for (const m of msgs) {
      const doc = toDoc(m, userId, account._id);
      have.set(doc.gmailId, await Email.findOneAndUpdate({ user: userId, gmailId: doc.gmailId }, { $setOnInsert: doc }, { upsert: true, new: true }));
    }
    return { items: await attachClassifications(ids.map((i) => have.get(i)), userId), nextPageToken: data.nextPageToken || null };
  });
}

const ACTIONS = {
  read: { remove: ['UNREAD'], set: { isRead: true } },
  unread: { add: ['UNREAD'], set: { isRead: false } },
  archive: { remove: ['INBOX'], set: { isArchived: true } },
  unarchive: { add: ['INBOX'], set: { isArchived: false } },
};

export async function bulk(userId, ids, action) {
  const unique = [...new Set(ids)];
  const emails = await Email.find({ _id: { $in: unique }, user: userId }).select('gmailId account');
  if (emails.length !== unique.length) throw ApiError.notFound('One or more emails not found');
  const a = ACTIONS[action];
  const byAccount = new Map();
  emails.forEach((e) => byAccount.set(String(e.account), [...(byAccount.get(String(e.account)) || []), e.gmailId]));
  for (const [accountId, gmailIds] of byAccount) {
    await withGmail(userId, accountId, (gmail) =>
      gmail.users.messages.batchModify({ userId: 'me', requestBody: { ids: gmailIds, addLabelIds: a.add || [], removeLabelIds: a.remove || [] } }));
  }
  const update = { $set: a.set };
  if (a.add) update.$addToSet = { labels: { $each: a.add } };
  if (a.remove) update.$pull = { labels: { $in: a.remove } };
  await Email.updateMany({ _id: { $in: unique }, user: userId }, update);
  return { modified: unique.length };
}

// Callers must have validated explicit user confirmation (confirm: true) before reaching these.
export async function send(userId, dto) {
  return withGmail(userId, dto.accountId, async (gmail, account) => {
    const raw = buildRaw({ from: account.email, to: dto.to, cc: dto.cc, bcc: dto.bcc, subject: dto.subject, text: dto.body });
    const { data } = await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
    return { gmailId: data.id, threadId: data.threadId };
  });
}

export async function reply(userId, emailId, { body, replyAll }) {
  const email = await getOwned(userId, emailId, '+bodyText +references');
  return withGmail(userId, email.account, async (gmail, account) => {
    await ensureFull(gmail, email);
    const self = account.email;
    const primary = email.replyTo?.email || email.from.email;
    const to = [primary];
    let cc = [];
    if (replyAll) {
      const rest = [...email.to, ...email.cc].map((a) => a.email).filter((e) => e && e !== self && e !== primary);
      cc = [...new Set(rest)];
    }
    const subject = /^re:/i.test(email.subject) ? email.subject : `Re: ${email.subject}`;
    const refs = [email.references, email.messageIdHeader].filter(Boolean).join(' ');
    const raw = buildRaw({ from: self, to, cc, subject, text: body, inReplyTo: email.messageIdHeader, references: refs || undefined });
    const { data } = await gmail.users.messages.send({ userId: 'me', requestBody: { raw, threadId: email.threadId } });
    await Email.updateOne({ _id: email._id }, { repliedAt: new Date(), awaitingReply: false });
    return { gmailId: data.id, threadId: data.threadId };
  });
}
