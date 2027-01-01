// Adapter rules: manifests parse.
import { finding } from '../links.js';

export default function adapters(repo) {
  const out = [];
  for (const m of repo.adapters.manifests) {
    try {
      JSON.parse(m.text);
    } catch (e) {
      out.push(finding(m.rel, 1, 'manifest-json', `not valid JSON: ${e.message}`));
    }
  }

  return out;
}
