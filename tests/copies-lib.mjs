// What tests/copies.test.mjs compares: a copied file's code below its top comment, or named
// functions and constants inside it, hashed. Plan: CLAUDE.md rule 6, tools/copies.json
import { createHash } from 'node:crypto';

const sha = (text) => createHash('sha256').update(text).digest('hex');

// The file without its top comment (the lines starting with // before the first line of code).
export function body(text) {
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length && lines[i].startsWith('//')) i++;
  return lines.slice(i).join('\n').trim();
}

// One top-level function or constant: from its first line to the line before the next top-level
// statement, without comment lines at its end.
export function part(text, name) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^(export )?(async )?(function|const) ${name}\\b`).test(l));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^(export |async |function |const |import |\/\/)/.test(lines[end])) end++;
  while (end > start + 1 && lines[end - 1].trim() === '') end--;
  return lines.slice(start, end).join('\n').trim();
}

// The hash of what's compared for one entry of tools/copies.json, or null if something's missing.
export function hashOf(text, entry) {
  if (!entry.parts) return sha(body(text));
  const parts = entry.parts.map((n) => part(text, n));
  return parts.includes(null) ? null : sha(parts.join('\n\n'));
}
