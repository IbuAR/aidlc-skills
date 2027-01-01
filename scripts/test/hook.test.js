import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeRepo, SCRIPTS } from './helpers.js';

const HOOK = path.resolve(SCRIPTS, '../hooks/command-safety');
const CONFIG = '.aidlc/aidlc-config.json';
const repo = (config) => makeRepo(config === undefined ? {} : { [CONFIG]: typeof config === 'string' ? config : JSON.stringify(config) });

/** Run the hook as Claude Code does. Returns 'allow', 'ask', 'deny' or 'block' (exit 2). */
function decide(command, root = repo(), extra = {}) {
  const input = typeof command === 'string' ? JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: root, ...extra }) : command.raw;
  const r = spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8' });
  if (r.status === 2) return 'block';
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : 'allow';
}

test('without a config, the default commands ask for approval', () => {
  for (const c of ['rm -rf build', 'git reset --hard HEAD~1', 'git push --force', 'git clean -fd', 'git branch -D x']) assert.equal(decide(c), 'ask', c);
});

test('ordinary commands pass', () => {
  for (const c of ['ls', 'rm notes.txt', 'git push -u origin feat/x', 'git commit -m "docs: never rm -rf"', 'echo git push --force']) assert.equal(decide(c), 'allow', c);
});

test('every command in a chain, pipe or subshell is checked', () => {
  for (const c of ['ls && rm -rf x', 'true; git reset --hard', 'ls | xargs rm -rf', 'bash -c "git push --force"', 'echo $(rm -rf x)', 'FOO=1 /bin/rm -rf x', 'git -C sub push --force']) {
    assert.equal(decide(c), 'ask', c);
  }
});

test('rules come from the config: requireApproval asks, deny denies, deny wins', () => {
  const root = repo({ commandSafety: { requireApproval: ['make reset', 'npm publish'] }, permissions: { deny: ['npm publish'] } });
  assert.equal(decide('make reset db', root), 'ask');
  assert.equal(decide('npm publish --tag x', root), 'deny');
  assert.equal(decide('ls && npm publish', root), 'deny');
  assert.equal(decide('rm -rf build', root), 'allow', 'a configured list replaces the defaults');
  assert.equal(decide('make resetx', root), 'allow', 'prefixes match whole words');
});

test('a config with models still loads its safety rules', () => {
  const root = repo({ permissions: { deny: ['make ship'] }, models: { 'claude-code': { build: 'sonnet' } } });
  assert.equal(decide('make ship', root), 'deny');
  assert.equal(decide('ls', root), 'allow');
});

test('the setup version does not change the verdicts', () => {
  for (const version of [1, 2]) {
    const root = repo({ version, commandSafety: { requireApproval: ['make reset'] }, permissions: { deny: ['make ship'] } });
    assert.deepEqual(['make reset', 'make ship', 'ls'].map((c) => decide(c, root)), ['ask', 'deny', 'allow'], `version ${version}`);
  }
});

test('the config is found from a subdirectory', () => {
  const root = makeRepo({ [CONFIG]: '{"permissions":{"deny":["make ship"]}}', 'a/b/x': '' });
  assert.equal(decide('make ship', path.join(root, 'a/b')), 'deny');
});

test('a config that cannot be read, or a line that cannot be parsed, asks', () => {
  assert.equal(decide('ls', repo('{ nope')), 'ask');
  assert.equal(decide('echo "unterminated'), 'ask');
});

test('input that is not a tool call is blocked; other tools are left alone', () => {
  assert.equal(decide({ raw: 'not json' }), 'block');
  assert.equal(decide('rm -rf /', repo(), { tool_name: 'Read' }), 'allow');
});

test('a rule matches every spelling and order of its flags', () => {
  for (const c of [
    'rm -fr build', 'rm -r -f build', 'rm -Rf build', 'rm --recursive --force build', 'sudo rm -rf build',
    'git push -f', 'git push origin feat/x --force', 'git push -uf origin feat/x', 'git push --force-with-lease origin feat/x',
    'git push origin +feat/x', 'git push origin --delete feat/x', 'git push origin :feat/x', 'git push --mirror', 'git push --no-verify origin feat/x',
    'git commit -n -m x', 'git commit --no-verify -m x', 'git clean -d -f', 'git clean -fdx', 'git branch -d -f x', 'git branch --delete --force x', 'git reset -q --hard',
  ]) assert.equal(decide(c), 'ask', c);
  for (const c of ['rm -r build', 'rm -f a', 'git branch -d x', 'git clean -n', 'git reset --soft HEAD~1', 'git commit -m "explain -f"']) assert.equal(decide(c), 'allow', c);
});

test('flag spellings apply to configured rules too', () => {
  const root = repo({ commandSafety: { requireApproval: ['make reset'] }, permissions: { deny: ['git push --force'] } });
  assert.equal(decide('make -s reset', root), 'ask');
  assert.equal(decide('git push -f origin x', root), 'deny');
});

const onBranch = (name) => {
  const root = makeRepo({ a: '' });
  spawnSync('git', ['init', '-q', '-b', name, root]);
  return root;
};

test('a push to the default branch asks, whatever the config says', () => {
  const root = repo({ commandSafety: { requireApproval: [] } });
  for (const c of ['git push origin main', 'git push origin master', 'git push origin HEAD:main', 'git push origin feat/x:refs/heads/main', 'git push -u origin main']) {
    assert.equal(decide(c, root), 'ask', c);
  }
  assert.equal(decide('git push origin feat/main-menu', root), 'allow');
});

test('a bare push, or a push of HEAD, depends on the current branch', () => {
  assert.equal(decide('git push', onBranch('main')), 'ask');
  assert.equal(decide('git push -u origin HEAD', onBranch('main')), 'ask');
  assert.equal(decide('git push', onBranch('feat/x')), 'allow');
  assert.equal(decide('git push origin HEAD', onBranch('feat/x')), 'allow');
});
