import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import plugin from '../../hooks/opencode.js';
import { makeRepo, SCRIPTS } from './helpers.js';

const root = makeRepo({
  '.aidlcignore': '.env\nsecrets/\n',
  '.aidlc/aidlc-config.json': '{"permissions":{"deny":["make ship"]}}',
  '.env': 'A=1',
  'src/a.ts': 'a',
  'secrets/token': 't',
});
const at = (p) => path.join(root, p);

const v1 = await plugin.server({ directory: root });
const call = (tool, args) => v1['tool.execute.before']({ tool }, { args });
const blocked = (tool, args, why = /aidlc/) => assert.rejects(call(tool, args), why, `${tool} ${JSON.stringify(args)}`);

test('ordinary calls pass', async () => {
  await call('read', { filePath: at('src/a.ts') });
  await call('bash', { command: 'ls' });
  await call('todowrite', { todos: [] });
});

test('ignored paths are blocked in every file and search tool', async () => {
  await blocked('read', { filePath: at('.env') });
  await blocked('edit', { filePath: at('.env') });
  await blocked('write', { filePath: at('secrets/n') });
  await blocked('grep', { pattern: 'A', include: '.env' });
  await blocked('list', { path: at('secrets') });
  await blocked('apply_patch', { patchText: '*** Begin Patch\n*** Update File: .env\n*** End Patch' });
});

test('denied commands are blocked, and one that needs approval says to run it yourself', async () => {
  await blocked('bash', { command: 'make ship' });
  await blocked('bash', { command: 'git reset --hard' }, /run it yourself/);
  await blocked('bash', { command: 'cat token', workdir: at('secrets') });
});

test('a guarded call whose arguments cannot be read is blocked', async () => {
  await assert.rejects(call('read', {}));
});

test('OpenCode 2 gets the same rules', async () => {
  const hooks = {};
  await plugin.setup({ tool: { hook: (name, fn) => (hooks[name] = fn) }, location: { directory: root } });
  await assert.rejects(async () => hooks['execute.before']({ tool: 'shell', input: { command: 'make ship' } }), /aidlc/);
  await assert.rejects(async () => hooks['execute.before']({ tool: 'read', input: { path: at('.env') } }), /aidlc/);
});

test('the package exports the plugin', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(SCRIPTS, '../package.json'), 'utf8'));
  assert.equal(pkg.exports['.'], './hooks/opencode.js');
  assert.equal(pkg.main, './hooks/opencode.js');
  assert.equal(plugin.id, 'aidlc-skills');
});
