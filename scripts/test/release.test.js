import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { bumpFor, planRelease, renderNotes } from '../lib/release.js';
import { extractSection, refreshUnreleased, rollChangelog } from '../lib/version.js';
import { readFileSync } from 'node:fs';
import { makeRepo, write, SCRIPTS } from './helpers.js';

test('bumpFor: fix is patch, feat is minor, highest wins', () => {
  assert.equal(bumpFor(['fix: a'], '1.0.0'), 'patch');
  assert.equal(bumpFor(['fix: a', 'feat: b'], '1.0.0'), 'minor');
  assert.equal(bumpFor(['docs: a', 'test: b', 'chore: c', 'ci: d'], '1.0.0'), null);
});

test('bumpFor: breaking is major, but only minor while 0.x', () => {
  assert.equal(bumpFor(['feat(plan)!: x'], '1.4.0'), 'major');
  assert.equal(bumpFor(['fix: x\n\nBREAKING CHANGE: y'], '1.4.0'), 'major');
  assert.equal(bumpFor(['feat!: x'], '0.3.0'), 'minor');
});

test('bumpFor ignores release commits and non-conventional messages', () => {
  assert.equal(bumpFor(['chore(release): 0.2.0', 'T30: stuff'], '0.1.0'), null);
});

test('bumpFor: unknown types release nothing, and ! or a footer works on any type', () => {
  assert.equal(bumpFor(['wip: x', 'feature: y', 'Update readme'], '1.0.0'), null);
  assert.equal(bumpFor(['fix!: x'], '1.0.0'), 'major');
  assert.equal(bumpFor(['chore!: x'], '1.0.0'), 'major');
  assert.equal(bumpFor(['docs: x\n\nBREAKING-CHANGE: y'], '1.0.0'), 'major');
  assert.equal(bumpFor(['feat(a/b.c): x'], '1.0.0'), 'minor');
  assert.equal(bumpFor(['perf: x'], '1.0.0'), 'patch');
});

test('renderNotes: a breaking fix is listed once as breaking and once as fixed; unknown types are skipped', () => {
  const out = renderNotes([
    { sha: 'aaaaaaaa1', message: 'fix(x)!: gone' },
    { sha: 'bbbbbbbb2', message: 'wip: nope' },
    { sha: 'cccccccc3', message: 'chore(release): 0.2.0' },
  ]);
  assert.equal(out, '### Breaking changes\n- **x:** gone (aaaaaaa)\n\n### Fixed\n- **x:** gone (aaaaaaa)');
});

test('planRelease returns the next version', () => {
  assert.deepEqual(planRelease(['feat: a'], '0.1.0'), { bump: 'minor', version: '0.2.0' });
  assert.equal(planRelease(['docs: a'], '0.1.0'), null);
});

test('renderNotes groups commits and skips the rest', () => {
  const out = renderNotes([
    { sha: 'aaaaaaaa1', message: 'feat(review): add persona' },
    { sha: 'bbbbbbbb2', message: 'fix: typo' },
    { sha: 'cccccccc3', message: 'docs: words' },
    { sha: 'dddddddd4', message: 'feat(plan)!: reshape' },
  ]);
  assert.match(out, /### Breaking changes\n- \*\*plan:\*\* reshape \(dddddd/);
  assert.match(out, /### Added\n- \*\*review:\*\* add persona \(aaaaaaa\)/);
  assert.match(out, /### Fixed\n- typo/);
  assert.doesNotMatch(out, /words/);
});

test('rollChangelog puts notes inside the new section', () => {
  const out = rollChangelog('## [Unreleased]\n', '0.2.0', '2026-02-02', '### Added\n- x');
  assert.match(out, /## \[Unreleased\]\n\n## \[0\.2\.0\] - 2026-02-02\n\n### Added\n- x\n/);
});

test('next-version CLI: needs a tag, then reads commits since it', () => {
  const root = makeRepo({ 'plugin.json': '{"name":"a","version":"0.1.0"}\n' });
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  git('init', '-q'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't'); git('config', 'commit.gpgsign', 'false'); git('config', 'tag.gpgsign', 'false');
  git('add', '.'); git('commit', '-q', '-m', 'chore: init');
  const cli = () => spawnSync(process.execPath, [path.join(SCRIPTS, 'next-version'), '--root', root], { cwd: root, encoding: 'utf8' });
  assert.equal(cli().status, 2);
  git('tag', 'v0.1.0');
  assert.equal(cli().stdout.trim(), 'none');
  write(root, 'x.txt', 'x'); git('add', '.'); git('commit', '-q', '-m', 'feat: add x');
  assert.equal(cli().stdout.trim(), 'minor 0.2.0');
});

test('refreshUnreleased inserts, replaces and removes the generated block, keeping hand-written lines', () => {
  const base = '# C\n\n## [Unreleased]\n\n- hand written\n\n## [0.1.0] - d\n';
  const once = refreshUnreleased(base, '### Added\n- a');
  assert.match(once, /## \[Unreleased\]\n\n<!-- unreleased:start[^\n]*\n### Added\n- a\n<!-- unreleased:end -->\n\n- hand written/);
  const twice = refreshUnreleased(once, '### Added\n- a\n- b');
  assert.match(twice, /- a\n- b\n<!-- unreleased:end -->/);
  assert.equal(refreshUnreleased(twice, '### Added\n- a\n- b'), twice);
  assert.equal(refreshUnreleased(twice, ''), '# C\n\n## [Unreleased]\n\n- hand written\n\n## [0.1.0] - d\n');
});

test('rollChangelog carries the generated block into the new version and drops the markers', () => {
  const withBlock = refreshUnreleased('# C\n\n## [Unreleased]\n\n## [0.1.0] - d\n', '### Added\n- a');
  const rolled = rollChangelog(withBlock, '0.2.0', '2026-02-02');
  assert.match(rolled, /## \[Unreleased\]\n\n## \[0\.2\.0\] - 2026-02-02\n\n### Added\n- a\n/);
  assert.doesNotMatch(rolled, /unreleased:(start|end)/);
});

test('update-changelog CLI fills Unreleased from commits since the tag, and is idempotent', () => {
  const root = makeRepo({ 'plugin.json': '{"name":"a","version":"0.1.0"}\n', 'CHANGELOG.md': '# C\n\n## [Unreleased]\n\n## [0.1.0] - d\n' });
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  git('init', '-q'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't'); git('config', 'commit.gpgsign', 'false'); git('config', 'tag.gpgsign', 'false');
  git('add', '.'); git('commit', '-q', '-m', 'chore: init'); git('tag', 'v0.1.0');
  write(root, 'x.txt', 'x'); git('add', '.'); git('commit', '-q', '-m', 'feat(plan): add x');
  const cli = () => spawnSync(process.execPath, [path.join(SCRIPTS, 'update-changelog'), '--root', root], { cwd: root, encoding: 'utf8' });
  assert.equal(cli().status, 0);
  const text = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  assert.match(text, /### Added\n- \*\*plan:\*\* add x \(/);
  assert.match(cli().stdout, /already up to date/);
});

test('extractSection returns one version body without headings or link definitions', () => {
  const cl = '# C\n\n## [Unreleased]\n\n## [0.2.0] - d\n\n### Added\n- a\n\n## [0.1.0] - d\n\n- first\n\n[Unreleased]: https://x/compare\n[0.1.0]: https://x/tag\n';
  assert.equal(extractSection(cl, '0.2.0'), '### Added\n- a');
  assert.equal(extractSection(cl, '0.1.0'), '- first');
  assert.equal(extractSection(cl, '9.9.9'), '');
});

test('changelog-section CLI prints the section and fails when it is missing', () => {
  const root = makeRepo({ 'CHANGELOG.md': '## [Unreleased]\n\n## [0.1.0] - d\n\n- first\n' });
  const cli = (v) => spawnSync(process.execPath, [path.join(SCRIPTS, 'changelog-section'), v, '--root', root], { encoding: 'utf8' });
  assert.equal(cli('0.1.0').stdout.trim(), '- first');
  assert.equal(cli('0.2.0').status, 1);
});

test('extractSection matches the exact version, not one it is a prefix of', () => {
  const cl = '# C\n\n## [1.2.30] - d\n\n- thirty\n\n## [1.2.3-rc.1] - d\n\n- rc\n\n## [1.2.3] - d\n\n- three\n\n## v1.2.0\n\n- old\n';
  assert.equal(extractSection(cl, '1.2.3'), '- three');
  assert.equal(extractSection(cl, '1.2.30'), '- thirty');
  assert.equal(extractSection(cl, '1.2.3-rc.1'), '- rc');
  assert.equal(extractSection(cl, '1.2.0'), '- old');
  assert.equal(extractSection(cl, '1.2'), '');
});

test('changelog-section CLI prints the exact version body', () => {
  const root = makeRepo({ 'CHANGELOG.md': '# C\n\n## [1.2.30] - d\n\n- thirty\n\n## [1.2.3] - d\n\n- three\n' });
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, 'changelog-section'), '1.2.3', '--root', root], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '- three');
});

test('bumpFor: a git revert and a revert: commit are patches, on 0.x and after', () => {
  assert.equal(bumpFor(['Revert "feat: x"'], '1.0.0'), 'patch');
  assert.equal(bumpFor(['Revert "feat(plan)!: x"'], '1.0.0'), 'patch');
  assert.equal(bumpFor(['Revert "feat: x"'], '0.3.0'), 'patch');
  assert.equal(bumpFor(['revert: x'], '1.0.0'), 'patch');
  assert.equal(bumpFor(['Revert "chore(release): 0.2.0"'], '0.2.0'), null);
});

test('renderNotes lists reverts under Reverted, never as breaking', () => {
  const out = renderNotes([
    { sha: 'aaaaaaaa1', message: 'Revert "feat(plan)!: reshape"\n\nThis reverts commit 123.' },
    { sha: 'bbbbbbbb2', message: 'revert: undo the thing' },
    { sha: 'cccccccc3', message: 'fix: typo' },
  ]);
  assert.equal(out, '### Fixed\n- typo (ccccccc)\n\n### Reverted\n- **plan:** reshape (aaaaaaa)\n- undo the thing (bbbbbbb)');
});
