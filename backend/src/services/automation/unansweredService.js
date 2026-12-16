import { Email } from '../../models/Email.js';
import { EmailClassification } from '../../models/EmailClassification.js';
import { UserSettings } from '../../models/UserSettings.js';
import { hasReplied } from '../emailService.js';
import { enqueue } from '../../queues/index.js';
import { emitToUser } from '../../sockets/index.js';

const AUTO_SENDER = /(no-?reply|do-?not-?reply|notifications?@|mailer-daemon)/i;

// Flags important/reply-worthy emails that stayed unanswered past the user's threshold (checks Gmail for a reply).
export async function detectUnanswered(userId, { limit = 30 } = {}) {
  const settings = await UserSettings.findOne({ user: userId }).select('unansweredAfterHours');
  const hours = settings?.unansweredAfterHours ?? 48;
  const cutoff = new Date(Date.now() - hours * 3600e3);
  const oldest = new Date(Date.now() - 14 * 864e5);

  const cls = await EmailClassification.find({ user: userId, $or: [{ recommendedAction: 'reply' }, { isImportant: true }] })
    .sort({ classifiedAt: -1 }).limit(300).select('email');
  const candidates = await Email.find({
    _id: { $in: cls.map((c) => c.email) }, user: userId, isArchived: false, awaitingReply: false, repliedAt: null,
    receivedAt: { $lt: cutoff, $gt: oldest },
  }).sort({ receivedAt: -1 }).limit(limit);

  const flagged = [];
  for (const email of candidates) {
    if (AUTO_SENDER.test(email.from?.email || '')) continue;
    try {
      if (await hasReplied(userId, email)) { email.repliedAt = new Date(); await email.save(); continue; }
    } catch { break; } // Gmail unavailable/revoked: try again next run
    email.awaitingReply = true;
    await email.save();
    flagged.push(email.id);
    emitToUser(userId, 'email:awaiting-reply', { emailId: email.id });
    await enqueue('runAutomations', { userId, emailId: email.id, trigger: 'unanswered' });
  }
  return { checked: candidates.length, flagged };
}
