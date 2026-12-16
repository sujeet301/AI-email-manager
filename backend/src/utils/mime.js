import { ApiError } from './ApiError.js';

const safe = (v) => {
  if (/[\r\n]/.test(v)) throw ApiError.badRequest('Invalid characters in header value');
  return v;
};
const encodeHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`);
const wrap = (b64) => b64.replace(/(.{76})/g, '$1\r\n');

// Builds an RFC 2822 plain-text message, base64url encoded for gmail.users.messages.send.
export function buildRaw({ from, to, cc = [], bcc = [], subject, text, inReplyTo, references }) {
  const h = [
    `From: ${safe(from)}`,
    `To: ${to.map(safe).join(', ')}`,
    ...(cc.length ? [`Cc: ${cc.map(safe).join(', ')}`] : []),
    ...(bcc.length ? [`Bcc: ${bcc.map(safe).join(', ')}`] : []),
    `Subject: ${encodeHeader(safe(subject))}`,
    ...(inReplyTo ? [`In-Reply-To: ${safe(inReplyTo)}`] : []),
    ...(references ? [`References: ${safe(references)}`] : []),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ];
  const msg = `${h.join('\r\n')}\r\n\r\n${wrap(Buffer.from(text, 'utf8').toString('base64'))}`;
  return Buffer.from(msg).toString('base64url');
}
