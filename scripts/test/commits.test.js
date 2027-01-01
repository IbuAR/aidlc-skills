import test from 'node:test';
import assert from 'node:assert/strict';
import { lintCommit, isBreaking, parseHeader } from '../lib/commits.js';
import { makeRepo, write } from './helpers.js';
import { spawnSync } from 'node:child_process';
import { SCRIPTS } from './helpers.js';
import path from 'node:path';

test('conforming headers pass', () => {
  for (const m of ['feat: add x', 'fix(scripts): handle y', 'feat(plan)!: drop z', 'chore(release): 0.2.0', 'docs: a\n\nbody\n\nCo-Authored-By: A <a@b.c>']) {
    assert.deepEqual(lintCommit(m), [], m);
  }
});

test('non-conforming headers are reported', () => {
  for (const m of ['T30 (part): stuff', 'Add x', 'feat:no space', 'feat: ', 'Feat: x', 'wip: x', 'feat: ends with period.']) {
    assert.ok(lintCommit(m).length > 0, m);
  }
});

test('long headers and a missing blank line are reported', () => {
  assert.ok(lintCommit(`feat: ${'x'.repeat(70)}`).some((p) => /limit/.test(p)));
  assert.ok(lintCommit('feat: x\nbody right away').some((p) => /blank line/.test(p)));
});

test('merge, revert, fixup commits and comment lines are exempt or ignored', () => {
  assert.deepEqual(lintCommit('Merge branch main into x'), []);
  assert.deepEqual(lintCommit('fixup! feat: x'), []);
  assert.deepEqual(lintCommit('# comment\nfeat: x\n# more'), []);
});

test('isBreaking sees ! and BREAKING CHANGE footers', () => {
  assert.ok(isBreaking('feat(a)!: x'));
  assert.ok(isBreaking('feat: x\n\nBREAKING CHANGE: y'));
  assert.ok(!isBreaking('feat: x'));
});

test('check-commits CLI: --message and --range', () => {
  const root = makeRepo({ 'a.txt': 'a' });
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  git('init', '-q'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't'); git('config', 'commit.gpgsign', 'false');
  git('add', '.'); git('commit', '-q', '-m', 'feat: first');
  write(root, 'b.txt', 'b'); git('add', '.'); git('commit', '-q', '-m', 'not conventional');
  const cli = (...args) => spawnSync(process.execPath, [path.join(SCRIPTS, 'check-commits'), ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(cli('--message', 'fix: ok').status, 0);
  assert.equal(cli('--message', 'nope').status, 1);
  assert.equal(cli('--range', 'HEAD~1..HEAD').status, 1);
  assert.equal(cli('--range', 'HEAD~1').status, 0);
});

test('parseHeader splits a conforming header and returns null otherwise', () => {
  assert.deepEqual(parseHeader('feat(plan)!: reshape it'), { type: 'feat', scope: 'plan', breaking: true, subject: 'reshape it', revert: false });
  assert.deepEqual(parseHeader('fix: typo'), { type: 'fix', scope: undefined, breaking: false, subject: 'typo', revert: false });
  assert.equal(parseHeader('wip: x'), null);
  assert.equal(parseHeader('Update readme'), null);
  assert.equal(parseHeader('feat:  x'), null);
});

test('parseHeader flags a git revert header', () => {
  assert.deepEqual(parseHeader('Revert "feat: x"'), { type: 'revert', scope: undefined, breaking: false, subject: 'feat: x', revert: true });
});
