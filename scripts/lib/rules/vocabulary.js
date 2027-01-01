// Leftovers from the old framework must not ship. A denylist, so examples stay free to name other things.
import { finding } from '../links.js';

const RETIRED = [
  /progress\.md/,
  /aidlc-(define|ship|quality|tdd|debug|simplify|secure|perf)\b/,
  /\.aidlc\/context\//,
  /(?<![.\w/])aidlc\/<slug>/,
];

export default function vocabulary(repo) {
  const out = [];
  for (const doc of repo.shipped) {
    doc.lines.forEach((line, i) => {
      for (const re of RETIRED) {
        const m = re.exec(line);
        if (m) out.push(finding(doc.rel, i + 1, 'retired-name', `"${m[0]}" belongs to the old framework`));
      }
    });
  }
  return out;
}
