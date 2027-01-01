// Marketplace rules: the Claude Code catalog lists this plugin, points at the repo root, and cannot drift from plugin.json.
import { finding } from '../links.js';
import { SOURCE, readVersion } from '../version.js';

const REL = '.claude-plugin/marketplace.json';

export default function marketplace(repo) {
  const out = [];
  const file = repo.adapters.manifests.find((m) => m.rel === REL);
  if (!file) return out;
  let cat;
  try {
    cat = JSON.parse(file.text);
  } catch {
    return out; // manifest-json already reports it
  }
  const root = repo.adapters.manifests.find((m) => m.rel === SOURCE);
  let name;
  try {
    name = root && JSON.parse(root.text).name;
  } catch {
    name = undefined;
  }

  if (!cat.name || !cat.owner?.name) out.push(finding(REL, 1, 'marketplace-shape', 'needs "name" and "owner.name"'));
  const plugins = Array.isArray(cat.plugins) ? cat.plugins : [];
  if (!plugins.length) {
    out.push(finding(REL, 1, 'marketplace-shape', '"plugins" must be a non-empty array'));
    return out;
  }
  const seen = new Set();
  for (const p of plugins) {
    if (!p.name || p.source === undefined) out.push(finding(REL, 1, 'marketplace-shape', 'every plugin needs "name" and "source"'));
    if (seen.has(p.name)) out.push(finding(REL, 1, 'marketplace-shape', `duplicate plugin name ${p.name}`));
    seen.add(p.name);
  }
  const entry = plugins.find((p) => p.name === name);
  if (!entry) {
    out.push(finding(REL, 1, 'marketplace-plugin', `no entry for plugin "${name}" from ${SOURCE}`));
    return out;
  }
  if (entry.source !== './') out.push(finding(REL, 1, 'marketplace-plugin', `entry "${name}" must use source "./" (this repo is the plugin)`));
  const v = readVersion(root.text);
  if (entry.version !== undefined && entry.version !== v) {
    out.push(finding(REL, 1, 'marketplace-version', `entry version ${entry.version} differs from ${SOURCE} ${v}; omit it and let plugin.json decide`));
  }
  return out;
}
