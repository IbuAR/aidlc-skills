// Versioning rules: one semver, identical across manifests, and a changelog entry for it.
import { finding } from '../links.js';
import { SOURCE, VERSION_FILES } from '../manifests.js';
import { SEMVER_RE, readVersion, hasChangelogEntry } from '../version.js';

const FILES = new Set(VERSION_FILES);

export default function versioning(repo) {
  const out = [];
  const manifests = repo.adapters.manifests.filter((m) => FILES.has(m.rel));
  const source = manifests.find((m) => m.rel === SOURCE);
  const version = source && readVersion(source.text);
  if (!source) return out; // no root manifest: nothing to compare against (manifest rules cover absence elsewhere)

  if (version === undefined) {
    out.push(finding(SOURCE, 1, 'version-semver', 'missing "version" (the source of truth for the release)'));
    return out;
  }
  if (!SEMVER_RE.test(version)) {
    out.push(finding(SOURCE, 1, 'version-semver', `"${version}" is not a semver (x.y.z)`));
  }
  for (const m of manifests) {
    if (m.rel === SOURCE) continue;
    const v = readVersion(m.text);
    if (v !== version) {
      out.push(finding(m.rel, 1, 'version-sync', `version ${v ?? '(missing)'} differs from ${SOURCE} ${version}; run scripts/set-version ${version}`));
    }
  }
  if (repo.changelog && !hasChangelogEntry(repo.changelog.text, version)) {
    out.push(finding('CHANGELOG.md', 1, 'changelog-version', `no "## [${version}]" section for the current version`));
  }
  return out;
}
