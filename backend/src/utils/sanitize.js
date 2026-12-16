// Strip all HTML from user-provided text.
export const stripTags = (s) =>
  String(s ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim();

// Remove Mongo operator keys ($...) and dotted keys from request payloads.
export function stripMongoKeys(obj) {
  if (Array.isArray(obj)) return obj.map(stripMongoKeys);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      out[k] = stripMongoKeys(v);
    }
    return out;
  }
  return obj;
}
