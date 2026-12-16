import { Email } from '../models/Email.js';
import { ConnectedAccount } from '../models/ConnectedAccount.js';
import { UserSettings } from '../models/UserSettings.js';
import * as emailService from '../services/emailService.js';
import { classifyEmail } from '../services/ai/classificationService.js';
import { runRulesForEmail } from '../services/automation/automationService.js';
import { detectUnanswered } from '../services/automation/unansweredService.js';
import { generateDailySummary } from '../services/ai/dailySummaryService.js';
import { notify } from '../services/notificationService.js';
import { emitToUser } from '../sockets/index.js';
import { enqueue } from '../queues/index.js';

export const processors = {
  // Pull new mail, notify, then fan out classification and automation jobs.
  async syncAccount({ userId, accountId }) {
    const res = await emailService.sync(userId, { accountId });
    if (!res.newEmailIds.length) return res;
    const emails = await Email.find({ _id: { $in: res.newEmailIds } }).select('subject from snippet receivedAt');
    emails.slice(0, 20).forEach((e) => emitToUser(userId, 'email:new', { emailId: e.id, subject: e.subject, from: e.from, receivedAt: e.receivedAt }));
    await notify(userId, {
      type: 'new_email', title: emails.length === 1 ? `New email from ${emails[0].from?.name || emails[0].from?.email}` : `${emails.length} new emails`,
      message: emails.length === 1 ? emails[0].subject : undefined, data: { emailIds: res.newEmailIds.slice(0, 20) },
    });
    const settings = await UserSettings.findOne({ user: userId }).select('autoClassify');
    for (const id of res.newEmailIds) {
      if (settings?.autoClassify !== false) await enqueue('classifyEmail', { userId, emailId: id }, { jobId: `classify-${id}` });
      await enqueue('runAutomations', { userId, emailId: id, trigger: 'email_received' }, { jobId: `auto-received-${id}` });
    }
    return res;
  },

  async classifyEmail({ userId, emailId }) {
    const { cached } = await classifyEmail(userId, emailId);
    if (!cached) await enqueue('runAutomations', { userId, emailId, trigger: 'email_classified' }, { jobId: `auto-classified-${emailId}` });
  },

  async runAutomations({ userId, emailId, trigger }) { return runRulesForEmail(userId, emailId, trigger); },

  async detectUnanswered({ userId }) {
    if (!(await ConnectedAccount.exists({ user: userId, status: 'active' }))) return null;
    return detectUnanswered(userId);
  },

  async dailySummary({ userId }) { return generateDailySummary(userId); },
};
