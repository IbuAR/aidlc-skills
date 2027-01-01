import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeRepo, SCRIPTS } from './helpers.js';

const REPO = path.resolve(SCRIPTS, '..');
const root = makeRepo({
  '.aidlcignore': '.env\nsecrets/\n',
  '.aidlc/aidlc-config.json': '{"permissions":{"deny":["make ship"]}}',
  '.env': 'A=1',
  'src/a.ts': 'a',
});

/** Run the Codex entry. Returns { decision, reason }. */
function decide(tool_name, tool_input) {
  const input = typeof tool_name === 'object' ? tool_name.raw : JSON.stringify({ tool_name, tool_input, cwd: root });
  const r = spawnSync(process.execPath, [path.join(REPO, 'hooks/guard'), 'codex'], { input, encoding: 'utf8' });
  if (r.status === 2) return { decision: 'block', reason: r.stderr };
  assert.equal(r.status, 0, r.stderr);
  if (!r.stdout.trim()) return { decision: 'allow' };
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  return { decision: out.permissionDecision, reason: out.permissionDecisionReason };
}
const shell = (command) => decide('Bash', { command }).decision;
const patch = (...lines) => decide('apply_patch', { command: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') }).decision;

test('ordinary calls pass', () => {
  assert.equal(shell('ls'), 'allow');
  assert.equal(patch('*** Update File: src/a.ts', '@@', '-a', '+b'), 'allow');
});

test('Codex cannot ask, so a command that needs approval is denied and says why', () => {
  const { decision, reason } = decide('Bash', { command: 'git reset --hard' });
  assert.equal(decision, 'deny');
  assert.match(reason, /needs your approval.*run it yourself/i);
});

test('denied commands and ignored paths are denied', () => {
  assert.equal(shell('make ship'), 'deny');
  assert.equal(shell('cat .env'), 'deny');
});

test('every file a patch names is checked', () => {
  assert.equal(patch('*** Update File: .env', '@@', '+B=2'), 'deny');
  assert.equal(patch('*** Add File: secrets/new', '+x'), 'deny');
  assert.equal(patch('*** Delete File: .env'), 'deny');
  assert.equal(patch('*** Update File: src/a.ts', '*** Move to: secrets/a.ts'), 'deny');
  assert.equal(patch('*** Update File: src/a.ts', '@@', '+b', '*** Update File: .env', '@@', '+c'), 'deny');
  assert.equal(patch('*** Update File: .aidlcignore', '@@', '-.env'), 'deny', 'the safety files need a human too');
});

test('a patch that names no file, or input that is not JSON, is blocked', () => {
  assert.equal(decide('apply_patch', { command: 'nonsense' }).decision, 'block');
  assert.equal(decide({ raw: 'not json' }).decision, 'block');
});

test('an unknown assistant blocks', () => {
  const r = spawnSync(process.execPath, [path.join(REPO, 'hooks/guard'), 'nope'], { input: '{}', encoding: 'utf8' });
  assert.equal(r.status, 2, r.stderr);
});

test('the Codex manifest points at a hooks file whose command exists', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, '.codex-plugin/plugin.json'), 'utf8'));
  const hooks = JSON.parse(fs.readFileSync(path.join(REPO, manifest.hooks), 'utf8'));
  const [entry] = hooks.hooks.PreToolUse;
  assert.equal(entry.matcher, 'Bash|apply_patch');
  const [, script] = entry.hooks[0].command.match(/^"\$\{PLUGIN_ROOT\}\/(.+)" codex$/);
  assert.ok(fs.statSync(path.join(REPO, script)).mode & 0o111, `${script} is executable`);
});
