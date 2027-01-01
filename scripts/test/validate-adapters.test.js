import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo } from './good-repo.js';
import { validate } from '../lib/validate.js';

const rules = (root) => validate(root).map((f) => f.rule);
test('a good adapter set has no findings', () => {
  const root = goodRepo({
    'plugin.json': '{"name":"a","version":"0.1.0"}',
    '.codex-plugin/plugin.json': '{"name":"a","version":"0.1.0"}',
    '.claude-plugin/plugin.json': '{"name":"a","version":"0.1.0"}',
    'hooks/hooks.json': '{"hooks":{}}',
  });
  assert.deepEqual(validate(root), []);
});

test('manifest-json: a manifest that is not valid JSON is reported', () => {
  for (const rel of ['plugin.json', '.codex-plugin/plugin.json', '.claude-plugin/plugin.json', 'hooks/hooks.json']) {
    assert.ok(rules(goodRepo({ [rel]: '{ nope' })).includes('manifest-json'), rel);
  }
});
