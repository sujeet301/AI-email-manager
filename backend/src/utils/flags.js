// isImportant / isUrgent combine the AI result with flags set by automations.
export const deriveFlags = (c) => ({
  isImportant: c.category === 'Important' || (c.priority ?? 0) >= 70 || !!c.flaggedImportant,
  isUrgent: c.category === 'Urgent' || ['high', 'critical'].includes(c.urgency) || !!c.flaggedUrgent,
});
