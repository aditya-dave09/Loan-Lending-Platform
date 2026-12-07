const { randomInt, randomBytes, createHmac, timingSafeEqual } = require('node:crypto');
const MAX_ATTEMPTS = 5;
const RESEND_MS = 60_000;
const TTL_MS = 300_000;
function digest(secret, loanId, userId, nonce, otp) {
  return createHmac('sha256', secret).update(JSON.stringify(['loanforge-signing-otp-v1', loanId, userId, nonce, otp])).digest('hex');
}
function issue(secret, loanId, userId) {
  const otp = String(randomInt(0, 1_000_000)).padStart(6,'0');
  const nonce = randomBytes(16).toString('hex');
  const prefix = 'v1:' + nonce + ':' + digest(secret, loanId, userId, nonce, otp) + ':';
  return { otp, prefix, stored: prefix + '0' };
}
function inspect(stored) {
  const match = /^v1:([a-f0-9]{32}):([a-f0-9]{64}):([0-5])$/.exec(stored || '');
  return match ? { nonce: match[1], hash: match[2], attempts: Number(match[3]), prefix: 'v1:' + match[1] + ':' + match[2] + ':' } : null;
}
function matches(secret, loanId, userId, otp, record) {
  if (!record || record.attempts >= MAX_ATTEMPTS || !/^\d{6}$/.test(otp)) return false;
  return timingSafeEqual(Buffer.from(record.hash,'hex'),Buffer.from(digest(secret,loanId,userId,record.nonce,otp),'hex'));
}
module.exports = { issue, inspect, matches, MAX_ATTEMPTS, RESEND_MS, TTL_MS };
