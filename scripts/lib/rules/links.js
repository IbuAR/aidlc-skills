// Link rules: every references/ file a skill names exists inside that skill.
import { finding, linkRegex } from '../links.js';

export default function links(repo) {
  const out = [];
  for (const skill of repo.skills) {
    if (!skill.doc) continue;
    const present = new Set(repo.skillFiles.map((f) => f.rel));
    for (const doc of [skill.doc, ...skill.references]) {
      doc.lines.forEach((line, i) => {
        for (const m of line.matchAll(linkRegex(['references']))) {
          const rel = `${m[1]}/${m[2]}`;
          if (!present.has(`${skill.dir}/${rel}`)) out.push(finding(doc.rel, i + 1, 'link-unresolved', `${rel} does not exist inside ${skill.dir}/`));
        }
      });
    }
  }
  return out;
}
