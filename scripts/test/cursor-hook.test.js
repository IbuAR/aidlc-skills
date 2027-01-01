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

/** Run the Cursor entry. Cursor needs an answer every time: no output blocks the action. */
function decide(payload) {
  const input = JSON.stringify({ workspace_roots: [root], ...payload });
  // Plugin hooks run from the plugin's folder, not the project.
  const r = spawnSync(process.execPath, [path.join(REPO, 'hooks/guard'), 'cursor'], { input, encoding: 'utf8', cwd: REPO });
  if (r.status === 2) return 'block';
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout).permission;
}
const shell = (command, cwd = root) => decide({ hook_event_name: 'beforeShellExecution', command, cwd });
const readFile = (p) => decide({ hook_event_name: 'beforeReadFile', file_path: at(p), content: '' });
const tool = (tool_name, tool_input) => decide({ hook_event_name: 'preToolUse', tool_name, tool_input });

test('shell commands allow, ask and deny', () => {
  assert.equal(shell('ls'), 'allow');
  assert.equal(shell('git reset --hard'), 'ask');
  assert.equal(shell('make ship'), 'deny');
  assert.equal(shell('cat .env'), 'deny');
  assert.equal(shell('cat .env', ''), 'deny', 'an empty cwd falls back to the workspace');
});

test('reads of ignored files are denied', () => {
  assert.equal(readFile('.env'), 'deny');
  assert.equal(readFile('src/a.ts'), 'allow');
});

test('edits, deletes and searches are checked', () => {
  assert.equal(tool('Write', { file_path: at('secrets/n'), content: 'x' }), 'deny');
  assert.equal(tool('Delete', { path: at('.env') }), 'deny');
  assert.equal(tool('Grep', { pattern: 'A', glob: '.env' }), 'deny');
  assert.equal(tool('Write', { file_path: at('src/a.ts') }), 'allow');
});

test('Cursor only asks for shell commands, so a file edit that needs approval is denied', () => {
  assert.equal(tool('Write', { file_path: at('.aidlcignore') }), 'deny');
});

test('a call that cannot be read is blocked', () => {
  assert.equal(tool('Write', { nope: 1 }), 'block');
  assert.equal(decide({ hook_event_name: 'somethingNew' }), 'block');
});

test('the Cursor manifest and hooks fail closed', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, '.cursor-plugin/plugin.json'), 'utf8'));
  assert.equal(manifest.agents, './agents/');
  const { version, hooks } = JSON.parse(fs.readFileSync(path.join(REPO, manifest.hooks), 'utf8'));
  assert.equal(version, 1);
  assert.deepEqual(Object.keys(hooks), ['beforeShellExecution', 'beforeReadFile', 'preToolUse']);
  for (const [entry] of Object.values(hooks)) {
    assert.equal(entry.failClosed, true);
    assert.equal(entry.command, '"${CURSOR_PLUGIN_ROOT}/hooks/guard" cursor');
  }
});
