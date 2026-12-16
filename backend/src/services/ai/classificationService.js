import { EmailClassification } from '../../models/EmailClassification.js';
import { CATEGORIES, URGENCY, SENTIMENT, RECOMMENDED_ACTIONS } from '../../constants.js';
import { runStructured } from './structured.js';
import { SYSTEM_GUARD, wrap, emailBlock, PROMPT_VERSION } from './prompt.js';
import { classificationOut } from '../../validators/aiOutputs.js';
import { loadForAI } from './emailAnalysisService.js';
import { deriveFlags } from '../../utils/flags.js';
import { emitToUser } from '../../sockets/index.js';
import { notify } from '../notificationService.js';
import { UserSettings } from '../../models/UserSettings.js';

const SYSTEM = `You classify emails. ${SYSTEM_GUARD}
Return one JSON object: {"category": one of ${JSON.stringify(CATEGORIES)}, "priority": integer 0-100 (100 = needs action now), "urgency": one of ${JSON.stringify(URGENCY)}, "sentiment": one of ${JSON.stringify(SENTIMENT)}, "summary": max 200 chars, "recommendedAction": one of ${JSON.stringify(RECOMMENDED_ACTIONS)}}.
Use "Urgent" only for time-critical items. Promotional/Spam/Social get low priority.`;

// An existing AI/manual classification is reused (emails are immutable) unless force=true.
export async function classifyEmail(userId, emailId, { force = false, fetchBody = true } = {}) {
  const existing = await EmailClassification.findOne({ user: userId, email: emailId });
  if (existing?.classifiedAt && !force) return { classification: existing, cached: true };

  const { email, body, contentHash } = await loadForAI(userId, emailId, { fetchBody });
  const settings = await UserSettings.findOne({ user: userId }).select('aiProvider');
  const { data, provider } = await runStructured({
    system: SYSTEM, user: wrap('email', emailBlock(email, body)), schema: classificationOut, maxTokens: 300, provider: settings?.aiProvider,
  });

  const keepCategory = existing?.overridden && !force;
  const merged = {
    ...data,
    category: keepCategory ? existing.category : data.category,
    flaggedImportant: force ? false : !!existing?.flaggedImportant,
    flaggedUrgent: force ? false : !!existing?.flaggedUrgent,
  };
  const classification = await EmailClassification.findOneAndUpdate(
    { user: userId, email: emailId },
    { $set: { ...merged, ...deriveFlags(merged), overridden: keepCategory, source: keepCategory ? 'rule' : 'ai', contentHash, promptVersion: PROMPT_VERSION, provider, classifiedAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  emitToUser(userId, 'email:classified', { emailId: String(emailId), classification });
  if (classification.isUrgent || classification.priority >= 80) {
    await notify(userId, {
      type: 'classification_done', title: classification.isUrgent ? 'Urgent email' : 'High-priority email',
      message: `${email.subject}`.slice(0, 200), data: { emailId: String(emailId), category: classification.category },
    });
  }
  return { classification, cached: false };
}
