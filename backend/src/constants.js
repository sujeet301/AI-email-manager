export const CATEGORIES = ['Important', 'Work', 'Personal', 'Promotional', 'Social', 'Spam', 'Urgent'];
export const URGENCY = ['low', 'medium', 'high', 'critical'];
export const SENTIMENT = ['positive', 'neutral', 'negative'];
export const RECOMMENDED_ACTIONS = ['reply', 'follow_up', 'read', 'archive', 'ignore', 'review'];
export const TONES = ['formal', 'friendly', 'professional'];
export const LENGTHS = ['short', 'detailed'];
export const TRIGGERS = ['email_received', 'email_classified', 'unanswered'];
export const CONDITION_FIELDS = ['category', 'priority', 'urgency', 'sentiment', 'sender', 'senderDomain', 'subject'];
export const OPERATORS = ['equals', 'contains', 'startsWith', 'endsWith', 'in', 'gte', 'lte'];
// Automations never send email: there is deliberately no "send" action.
export const ACTION_TYPES = ['flag_important', 'flag_urgent', 'set_category', 'mark_read', 'archive', 'generate_draft', 'create_reminder', 'notify'];
export const NOTIFICATION_TYPES = ['new_email', 'classification_done', 'draft_ready', 'automation', 'reminder', 'daily_summary', 'system'];
