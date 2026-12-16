const dec = (d) => Buffer.from(d || '', 'base64url').toString('utf8');

export function parseAddress(s = '') {
  const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim(), email: m[2].trim().toLowerCase() } : { name: '', email: s.trim().toLowerCase() };
}
export const parseAddressList = (s = '') =>
  s ? s.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(parseAddress).filter((a) => a.email) : [];

export function htmlToText(html = '') {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n').trim();
}

export const headerMap = (payload) =>
  Object.fromEntries((payload?.headers || []).map((h) => [h.name.toLowerCase(), h.value]));

// Walks the MIME tree: returns best text body and attachment metadata (no attachment data).
export function parseFull(message) {
  let plain = '', html = '';
  const attachments = [];
  const walk = (part) => {
    if (!part) return;
    if (part.filename && part.body?.attachmentId) {
      attachments.push({ filename: part.filename, mimeType: part.mimeType, size: part.body.size, attachmentId: part.body.attachmentId });
    } else if (part.mimeType === 'text/plain' && part.body?.data) plain += dec(part.body.data);
    else if (part.mimeType === 'text/html' && part.body?.data) html += dec(part.body.data);
    (part.parts || []).forEach(walk);
  };
  walk(message.payload);
  const h = headerMap(message.payload);
  return {
    gmailId: message.id,
    threadId: message.threadId,
    from: parseAddress(h.from),
    to: parseAddressList(h.to),
    cc: parseAddressList(h.cc),
    replyTo: h['reply-to'] ? parseAddress(h['reply-to']) : undefined,
    subject: h.subject || '(no subject)',
    date: message.internalDate ? new Date(Number(message.internalDate)) : undefined,
    text: plain.trim() || htmlToText(html),
    attachments,
    messageIdHeader: h['message-id'],
    inReplyTo: h['in-reply-to'],
    references: h.references,
  };
}
