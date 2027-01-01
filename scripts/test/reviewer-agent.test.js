import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import plugin from '../../hooks/opencode.js';
import { read, SCRIPTS } from './helpers.js';

const agent = read(path.resolve(SCRIPTS, '..'), 'agents/aidlc-reviewer.md');

test('tools are a list: Antigravity types it so, and Claude Code and Copilot accept it', () => {
  assert.match(agent, /^tools: \[Read, Grep, Glob, Bash, Write, Edit\]$/m);
});

test('the OpenCode plugin registers the reviewer as a subagent', async () => {
  const config = {};
  await (await plugin.server({ directory: '.' })).config(config);
  const reviewer = config.agent['aidlc-reviewer'];
  assert.equal(reviewer.mode, 'subagent');
  assert.match(reviewer.description, /fresh context/);
  assert.match(reviewer.prompt, /^# aidlc reviewer\n/);
  assert.doesNotMatch(reviewer.prompt, /^name:/m);
});

test('a reviewer the project already defines is kept', async () => {
  const config = { agent: { 'aidlc-reviewer': { prompt: 'mine' } } };
  await (await plugin.server({ directory: '.' })).config(config);
  assert.equal(config.agent['aidlc-reviewer'].prompt, 'mine');
});
