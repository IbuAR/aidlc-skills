// Link scanning and the finding format shared by validate and check-install.
import fs from 'node:fs';
import path from 'node:path';
import { splitLines } from './markdown.js';

/** A fresh global regex for `<dir>/x.md` links (not part of a longer path). Groups: 1 = dir, 2 = file. */
export function linkRegex(dirs) {
  return new RegExp(`(?<![\\w./-])(${dirs.join('|')})\\/([A-Za-z0-9][A-Za-z0-9._-]*\\.md)`, 'g');
}

/** Return [{ rel, line }] for every agents/ or references/ link in a text. */
export function extractLinks(text) {
  const out = [];
  splitLines(text).forEach((lineText, i) => {
    for (const m of lineText.matchAll(linkRegex(['agents', 'references']))) out.push({ rel: `${m[1]}/${m[2]}`, line: i + 1 });
  });
  return out;
}

export function finding(file, line, rule, message) {
  return { path: file, line, rule, message };
}

export function formatFinding(f) {
  return `${f.path}:${f.line}: ${f.rule}: ${f.message}`;
}

export function listSkills(root) {
  const dir = path.join(root, 'skills');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'SKILL.md')))
    .map((d) => d.name)
    .sort();
}
