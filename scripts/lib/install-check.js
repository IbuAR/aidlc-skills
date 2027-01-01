// Check that skills installed by `npx skills add` are self-contained (success criterion 5).
import fs from 'node:fs';
import path from 'node:path';
import { finding, linkRegex } from './links.js';
import { splitLines } from './markdown.js';

const SKIP = new Set(['node_modules', '.git']);

function findSkillDirs(dir, depth = 0, out = []) {
  if (depth > 8 || !fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const abs = path.join(dir, name);
    let st;
    try { st = fs.statSync(abs); } catch { continue; } // broken symlink
    if (st.isDirectory()) {
      if (fs.existsSync(path.join(abs, 'SKILL.md'))) out.push(abs);
      else findSkillDirs(abs, depth + 1, out);
    }
  }
  return out;
}

function filesIn(dir, prefix = '', out = []) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (fs.statSync(abs).isDirectory()) filesIn(abs, rel, out);
    else out.push(rel);
  }
  return out;
}

/** Returns findings: install-empty, install-missing, install-dangling, install-script. */
export function verifyInstall(dir, { expected = [] } = {}) {
  const skills = findSkillDirs(dir);
  if (!skills.length) return [finding(dir, 1, 'install-empty', 'no installed skills (no SKILL.md found)')];
  const out = [];
  const installed = new Set(skills.map((s) => path.basename(s)));
  for (const name of expected) {
    if (!installed.has(name)) out.push(finding(dir, 1, 'install-missing', `skill ${name} is in the source but was not installed (the installer may have skipped it)`));
  }
  for (const skill of skills) {
    const rel = path.relative(dir, skill);
    const present = new Set(filesIn(skill));
    splitLines(fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8')).forEach((line, i) => {
      for (const m of line.matchAll(linkRegex(['agents', 'references', 'templates']))) {
        const link = `${m[1]}/${m[2]}`;
        if (!present.has(link)) out.push(finding(`${rel}/SKILL.md`, i + 1, 'install-dangling', `${link} was not installed with the skill`));
      }
    });
    for (const f of present) {
      if (!f.endsWith('.md')) out.push(finding(`${rel}/${f}`, 1, 'install-script', 'installed skills hold markdown only'));
    }
  }
  return out;
}
