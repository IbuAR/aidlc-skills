// The setup version is written in four places, because an installed skill can't read another skill's files.
// Onboard's config template is the source; the rest must agree with it.
import { finding } from '../links.js';

const ONBOARD = 'skills/aidlc-onboard/SKILL.md';
const CHANGES = 'skills/aidlc-onboard/references/setup-changes.md';
const CONFIG_RE = /^\s*"version":\s*(\d+)\b/;
const COPIES = [
  { rel: 'docs/conventions.md', re: CONFIG_RE },
  { rel: 'skills/aidlc/SKILL.md', re: /current setup version is (\d+)/ },
];

/** Every match of `re` in the doc: [{ version, line }]. */
function versions(doc, re) {
  return doc.lines.flatMap((text, i) => {
    const m = re.exec(text);
    return m ? [{ version: Number(m[1]), line: i + 1 }] : [];
  });
}

export default function setupVersion(repo) {
  const docs = new Map(repo.shipped.map((d) => [d.rel, d]));
  const onboard = docs.get(ONBOARD);
  if (!onboard) return [];
  const report = (rel, line, message) => finding(rel, line, 'setup-version', message);
  const [source] = versions(onboard, CONFIG_RE);
  if (!source) return [report(ONBOARD, 1, 'the config template has no numeric "version"')];
  const current = source.version;

  const out = [];
  for (const { rel, re } of COPIES) {
    const doc = docs.get(rel);
    if (!doc) continue;
    const [copy] = versions(doc, re);
    if (!copy) out.push(report(rel, 1, `does not state the setup version (${current})`));
    else if (copy.version !== current) out.push(report(rel, copy.line, `setup version ${copy.version} differs from ${current} in ${ONBOARD}`));
  }

  const changes = docs.get(CHANGES);
  if (!changes) return [...out, report(CHANGES, 1, 'missing: it lists what each setup version added')];
  const listed = versions(changes, /^## Version (\d+)\s*$/);
  for (let v = 2; v <= current; v++) {
    if (!listed.some((l) => l.version === v)) out.push(report(CHANGES, 1, `no "## Version ${v}" section`));
  }
  for (const l of listed.filter((l) => l.version > current)) {
    out.push(report(CHANGES, l.line, `version ${l.version} is newer than ${current} in ${ONBOARD}`));
  }
  return out;
}
