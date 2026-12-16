import crypto from 'node:crypto';
import { Email } from '../../models/Email.js';
import { ApiError } from '../../utils/ApiError.js';
import { getDetail } from '../emailService.js';
import { excerpt, PROMPT_VERSION } from './prompt.js';

// Loads an owned email and prepares the compact text sent to the model.
// Uses the full body when Gmail is reachable; falls back to the stored snippet otherwise.
export async function loadForAI(userId, emailId, { fetchBody = true } = {}) {
  let email = null;
  if (fetchBody) {
    try { email = await getDetail(userId, emailId); }
    catch (err) { if (err.status === 404) throw err; }
  }
  email ||= await Email.findOne({ _id: emailId, user: userId }).select('+bodyText');
  if (!email) throw ApiError.notFound('Email not found');
  const body = excerpt(email.bodyText || email.snippet || '');
  const contentHash = crypto.createHash('sha1').update([PROMPT_VERSION, email.subject, email.from?.email, body].join('\n')).digest('hex');
  return { email, body, contentHash };
}
