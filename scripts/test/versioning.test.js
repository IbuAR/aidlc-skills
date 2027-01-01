import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo } from './good-repo.js';
import { validate } from '../lib/validate.js';
import { run, read } from './helpers.js';
import { nextVersion, rollChangelog, updateLinks } from '../lib/version.js';

const manifest = (v) => `{\n  "name": "a",\n  "version": "${v}"\n}\n`;
const set = (v = '0.1.0', over = {}) =>
  goodRepo({ 'plugin.json': manifest(v), '.claude-plugin/plugin.json': manifest(v), '.codex-plugin/plugin.json': manifest(v), ...over });
const rules = (root) => validate(root).map((f) => f.rule);
const CL = (v) => `# Changelog\n\n## [Unreleased]\n\n## [${v}] - 2026-01-01\n`;

test('consistent versions and changelog have no findings', () => {
  assert.deepEqual(validate(set('0.1.0', { 'CHANGELOG.md': CL('0.1.0') })), []);
});

test('version-semver: a missing or malformed version is reported', () => {
  assert.deepEqual(rules(set('1.0')), ['version-semver']);
  assert.ok(rules(goodRepo({ 'plugin.json': '{"name":"a"}' })).includes('version-semver'));
});

test('version-sync: a manifest that differs from plugin.json is reported', () => {
  assert.deepEqual(rules(set('0.1.0', { '.codex-plugin/plugin.json': manifest('0.2.0') })), ['version-sync']);
});

test('changelog-version: a changelog without the current version is reported', () => {
  assert.deepEqual(rules(set('0.2.0', { 'CHANGELOG.md': CL('0.1.0') })), ['changelog-version']);
});

test('nextVersion resolves bumps and rejects garbage', () => {
  assert.equal(nextVersion('1.2.3', 'patch'), '1.2.4');
  assert.equal(nextVersion('1.2.3', 'minor'), '1.3.0');
  assert.equal(nextVersion('1.2.3', 'major'), '2.0.0');
  assert.equal(nextVersion('1.2.3', '3.0.0-rc.1'), '3.0.0-rc.1');
  assert.throws(() => nextVersion('1.2.3', 'big'));
});

test('rollChangelog moves Unreleased into a dated section once', () => {
  const once = rollChangelog('## [Unreleased]\n\n- x\n', '0.2.0', '2026-02-02');
  assert.match(once, /## \[Unreleased\]\n\n## \[0\.2\.0\] - 2026-02-02\n\n- x/);
  assert.equal(rollChangelog(once, '0.2.0', '2026-03-03'), once);
});

test('set-version updates every manifest and the changelog, then validates clean', () => {
  const root = set('0.1.0', { 'CHANGELOG.md': CL('0.1.0') });
  const res = run('set-version', ['minor'], root);
  assert.equal(res.status, 0, res.out);
  for (const f of ['plugin.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) assert.match(read(root, f), /"version": "0\.2\.0"/);
  assert.match(read(root, 'CHANGELOG.md'), /## \[0\.2\.0\] - \d{4}-\d{2}-\d{2}/);
  assert.deepEqual(validate(root), []);
});

test('set-version --dry-run changes nothing; a bad argument fails', () => {
  const root = set('0.1.0', { 'CHANGELOG.md': CL('0.1.0') });
  assert.equal(run('set-version', ['patch', '--dry-run'], root).status, 0);
  assert.match(read(root, 'plugin.json'), /0\.1\.0/);
  assert.equal(run('set-version', ['huge'], root).status, 1);
});

test('set-version fails when validation finds a problem after the bump', () => {
  const root = set('0.1.0', { 'CHANGELOG.md': '# Changelog\n' });
  const res = run('set-version', ['patch'], root);
  assert.equal(res.status, 1);
  assert.match(res.out, /changelog-version/);
});

test('updateLinks adds compare links, newest first, and is repeatable', () => {
  const start = '## [Unreleased]\n\n## [0.2.0] - d\n\n## [0.1.0] - d\n\n[Unreleased]: https://g/r/compare/v0.1.0...HEAD\n[0.1.0]: https://g/r/releases/tag/v0.1.0\n';
  const out = updateLinks(start, 'https://g/r.git', '0.1.0', '0.2.0');
  assert.match(out, /\n\n\[Unreleased\]: https:\/\/g\/r\/compare\/v0\.2\.0\.\.\.HEAD\n\[0\.2\.0\]: https:\/\/g\/r\/compare\/v0\.1\.0\.\.\.v0\.2\.0\n\[0\.1\.0\]: https:\/\/g\/r\/releases\/tag\/v0\.1\.0\n$/);
  assert.equal(updateLinks(out, 'https://g/r.git', '0.1.0', '0.2.0'), out);
  assert.equal(updateLinks('x\n', undefined, '0.1.0', '0.2.0'), 'x\n');
});

test('set-version writes compare links into the changelog', () => {
  const m = (v) => `{\n  "name": "a",\n  "version": "${v}",\n  "repository": "https://github.com/o/r"\n}\n`;
  const root = goodRepo({ 'plugin.json': m('0.1.0'), '.claude-plugin/plugin.json': m('0.1.0'), '.codex-plugin/plugin.json': m('0.1.0'), 'CHANGELOG.md': CL('0.1.0') });
  assert.equal(run('set-version', ['minor'], root).status, 0);
  const cl = read(root, 'CHANGELOG.md');
  assert.match(cl, /\[Unreleased\]: https:\/\/github\.com\/o\/r\/compare\/v0\.2\.0\.\.\.HEAD/);
  assert.match(cl, /\[0\.2\.0\]: https:\/\/github\.com\/o\/r\/compare\/v0\.1\.0\.\.\.v0\.2\.0/);
});
