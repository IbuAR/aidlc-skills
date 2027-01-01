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
const at = (p) => path.join(root, p);

/** Run the Copilot entry with a payload shaped as Copilot CLI 1.0.115 sends it. */
function decide(tool_name, tool_input) {
  const input = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input, cwd: root });
  const r = spawnSync(process.execPath, [path.join(REPO, 'hooks/guard'), 'copilot'], { input, encoding: 'utf8' });
  if (r.status === 2) return 'block';
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout).permissionDecision : 'allow';
}

test('shell rules deny and ask', () => {
  assert.equal(decide('Bash', { command: 'make ship' }), 'deny');
  assert.equal(decide('Bash', { command: 'git reset --hard' }), 'ask');
  assert.equal(decide('Bash', { command: 'ls' }), 'allow');
});

test('file tools name their file `path`', () => {
  assert.equal(decide('Read', { path: at('.env'), view_range: [1, 1] }), 'deny');
  assert.equal(decide('Edit', { path: at('.env'), old_str: 'A', new_str: 'B' }), 'deny');
  assert.equal(decide('Write', { path: at('secrets/new'), file_text: 'x' }), 'deny');
  assert.equal(decide('Edit', { path: at('.aidlcignore'), old_str: 'a', new_str: 'b' }), 'ask');
  assert.equal(decide('Read', { path: at('src/a.ts') }), 'allow');
});

test('an edit can arrive as a patch string', () => {
  const patch = (file) => `*** Begin Patch\n*** Update File: ${file}\n@@\n-a\n+b\n*** End Patch`;
  assert.equal(decide('Edit', patch('.env')), 'deny');
  assert.equal(decide('Edit', patch('src/a.ts')), 'allow');
});

test('searches are checked', () => {
  assert.equal(decide('Grep', { pattern: 'A', glob: '.env' }), 'deny');
  assert.equal(decide('Glob', { pattern: 'src/*.ts' }), 'allow');
});

test('a file call whose path cannot be read is blocked', () => {
  assert.equal(decide('Read', { file: at('.env') }), 'block');
  assert.equal(decide('Edit', 'nonsense'), 'block');
});

test('the root manifest points at Copilot hooks, not at the Claude ones', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, 'plugin.json'), 'utf8'));
  assert.equal(manifest.agents, 'agents/');
  const [entry] = JSON.parse(fs.readFileSync(path.join(REPO, manifest.hooks), 'utf8')).hooks.PreToolUse;
  assert.equal(entry.matcher, 'Bash|Read|Edit|Write|Glob|Grep');
  assert.match(entry.hooks[0].command, /^"\$\{PLUGIN_ROOT\}\/hooks\/guard" copilot$/);
});
