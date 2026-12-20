// Small helpers the Worker files share: time spans in milliseconds, and comparing two secrets in
// the same time whatever they hold. Copied from Lifehack (worker/src/lib/util.js); these two must
// stay the same as Lifehack's (tests/copies.test.mjs). Plan: docs/sessions/S06a-hosting.md
export const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;

// Compares two secrets in the same time whatever they hold.
export function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
