import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { ConnectedAccount } from '../models/ConnectedAccount.js';
import { Email } from '../models/Email.js';
import { EmailThread } from '../models/EmailThread.js';
import { EmailClassification } from '../models/EmailClassification.js';
import { EmailDraft } from '../models/EmailDraft.js';
import { AutomationRule } from '../models/AutomationRule.js';
import { AutomationLog } from '../models/AutomationLog.js';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { decrypt } from '../utils/crypto.js';
import { revokeToken } from './gmail/oauthClient.js';

export async function getSettings(userId) {
  return (await UserSettings.findOne({ user: userId })) || UserSettings.create({ user: userId });
}
export async function updateSettings(userId, dto) {
  const { notifications, ...rest } = dto;
  const set = { ...rest, ...Object.fromEntries(Object.entries(notifications || {}).map(([k, v]) => [`notifications.${k}`, v])) };
  await getSettings(userId);
  return UserSettings.findOneAndUpdate({ user: userId }, { $set: set }, { new: true });
}

export async function updateProfile(user, { name }) { user.name = name; await user.save(); return user; }

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash +refreshTokens');
  if (user.passwordHash && !(await user.checkPassword(currentPassword || ''))) throw ApiError.unauthorized('Current password is incorrect');
  await user.setPassword(newPassword);
  user.refreshTokens = []; // sign out everywhere
  await user.save();
}

export async function deleteAccount(userId, { password }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (user.passwordHash && !(await user.checkPassword(password || ''))) throw ApiError.unauthorized('Password is incorrect');
  const accounts = await ConnectedAccount.find({ user: userId }).select('+refreshTokenEnc');
  await Promise.all(accounts.map((a) => revokeToken(decrypt(a.refreshTokenEnc))));
  const by = { user: userId };
  await Promise.all([Email, EmailThread, EmailClassification, EmailDraft, AutomationRule, AutomationLog, Notification, UserSettings, ConnectedAccount]
    .map((m) => m.deleteMany(by)));
  await user.deleteOne();
}
