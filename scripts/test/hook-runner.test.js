import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeRepo, SCRIPTS } from './helpers.js';

const HOOKS = path.resolve(SCRIPTS, '../hooks');

test('a hook that crashes blocks the call instead of letting it through', () => {
  // A folder where the ignore file belongs makes reading it throw.
  const root = makeRepo({ '.aidlcignore/x': '' });
  const input = JSON.stringify({ tool_name: 'Read', tool_input: { file_path: 'a' }, cwd: root });
  const r = spawnSync(process.execPath, [path.join(HOOKS, 'aidlc-ignore')], { input, encoding: 'utf8' });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /aidlc aidlc-ignore: blocked/);
});
