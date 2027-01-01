// Load the repo into plain objects that rules inspect. All file reading happens here.
import fs from 'node:fs';
import path from 'node:path';
import { splitLines, parseFrontmatter } from './markdown.js';
import { MANIFESTS } from './manifests.js';

function loadDoc(root, rel) {
  const text = fs.readFileSync(path.join(root, rel), 'utf8');
  const lines = splitLines(text);
  return { rel, text, lines, fm: parseFrontmatter(lines) };
}

function listMd(root, dir) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs).filter((f) => f.endsWith('.md')).sort().map((f) => `${dir}/${f}`);
}

function listFilesRecursive(root, dir) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return [];
  const out = [];
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...listFilesRecursive(root, rel));
    else out.push({ rel, exec: (fs.statSync(path.join(root, rel)).mode & 0o111) !== 0 });
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function loadAdapters(root) {
  const manifests = MANIFESTS.filter((rel) => fs.existsSync(path.join(root, rel))).map((rel) => ({
    rel,
    text: fs.readFileSync(path.join(root, rel), 'utf8'),
  }));
  return { manifests };
}

/** Every file a user can end up with: what the retired-name rule reads. */
function loadShipped(root) {
  const files = ['skills', 'agents', 'hooks', 'docs'].flatMap((dir) => listFilesRecursive(root, dir)).map((f) => f.rel);
  for (const rel of ['README.md', 'AGENTS.md']) if (fs.existsSync(path.join(root, rel))) files.push(rel);
  return files.map((rel) => loadDoc(root, rel));
}

export function loadRepo(root) {
  const skillsDir = path.join(root, 'skills');
  const skills = fs.existsSync(skillsDir)
    ? fs
        .readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
        .map((name) => {
          const skillRel = `skills/${name}/SKILL.md`;
          const has = fs.existsSync(path.join(root, skillRel));
          const dir = `skills/${name}`;
          const references = listMd(root, `${dir}/references`).map((rel) => loadDoc(root, rel));
          return { name, dir, doc: has ? loadDoc(root, skillRel) : null, references };
        })
    : [];
  const agentsMdPath = path.join(root, 'AGENTS.md');
  return {
    root,
    skills,
    agents: listMd(root, 'agents').map((rel) => loadDoc(root, rel)),
    docs: listMd(root, 'docs').map((rel) => loadDoc(root, rel)),
    readme: fs.existsSync(path.join(root, 'README.md')) ? loadDoc(root, 'README.md') : null,
    skillFiles: listFilesRecursive(root, 'skills'),
    adapters: loadAdapters(root),
    shipped: loadShipped(root),
    fileExists: (rel) => fs.existsSync(path.join(root, rel)),
    changelog: fs.existsSync(path.join(root, 'CHANGELOG.md')) ? loadDoc(root, 'CHANGELOG.md') : null,
    agentsMd: fs.existsSync(agentsMdPath) ? loadDoc(root, 'AGENTS.md') : null,
  };
}
