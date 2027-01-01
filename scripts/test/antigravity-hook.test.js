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

/** Antigravity ignores a failing hook, so every answer has to exit 0. */
function send(input) {
  const r = spawnSync(process.execPath, [path.join(REPO, 'hooks/guard'), 'antigravity'], { input, encoding: 'utf8', cwd: REPO });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout).decision;
}
const decide = (name, args) => send(JSON.stringify({ toolCall: { name, args }, workspacePaths: [root] }));

test('shell commands allow, ask and deny', () => {
  assert.equal(decide('run_command', { CommandLine: 'ls' }), 'allow');
  assert.equal(decide('run_command', { CommandLine: 'git reset --hard' }), 'force_ask');
  assert.equal(decide('run_command', { CommandLine: 'make ship' }), 'deny');
  assert.equal(decide('run_command', { CommandLine: 'cat .env' }), 'deny');
});

test('file tools are checked, under current and older names', () => {
  assert.equal(decide('read_file', { Path: at('.env') }), 'deny');
  assert.equal(decide('write_file', { Path: at('secrets/n'), Content: 'x' }), 'deny');
  assert.equal(decide('edit_file', { Path: at('.aidlcignore') }), 'force_ask');
  assert.equal(decide('view_file', { AbsolutePath: at('.env') }), 'deny');
  assert.equal(decide('replace_file_content', { TargetFile: at('.env') }), 'deny');
  assert.equal(decide('grep_search', { SearchPath: root, Query: 'A', Includes: ['.env'] }), 'deny');
  assert.equal(decide('read_file', { Path: at('src/a.ts') }), 'allow');
});

test('anything that cannot be checked is denied with exit 0', () => {
  assert.equal(decide('read_file', { nope: 1 }), 'deny');
  assert.equal(decide('a_new_tool', {}), 'deny');
  assert.equal(send('not json'), 'deny');
});

test('the Antigravity manifest and root hooks file are in place', () => {
  assert.ok(fs.existsSync(path.join(REPO, '.antigravity-plugin/plugin.json')));
  const { aidlc } = JSON.parse(fs.readFileSync(path.join(REPO, 'hooks.json'), 'utf8'));
  const [entry] = aidlc.PreToolUse;
  for (const tool of ['run_command', 'read_file', 'write_file', 'edit_file', 'view_file', 'grep_search']) {
    assert.match(tool, new RegExp(`^(${entry.matcher})$`));
  }
  assert.match(entry.hooks[0].command, /^\.\/hooks\/guard antigravity \|\| echo '/);
});
