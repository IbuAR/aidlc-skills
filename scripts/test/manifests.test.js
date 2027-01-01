import test from 'node:test';
import assert from 'node:assert/strict';
import { VERSION_FILES, MANIFESTS } from '../lib/manifests.js';
import { VERSION_FILES as REEXPORTED } from '../lib/version.js';

test('MANIFESTS starts with the version files and adds the catalog and hooks', () => {
  assert.deepEqual(MANIFESTS.slice(0, VERSION_FILES.length), VERSION_FILES);
  assert.deepEqual(MANIFESTS.slice(VERSION_FILES.length), ['.claude-plugin/marketplace.json', 'hooks/hooks.json', 'hooks/codex.json', 'hooks/copilot.json', 'hooks/cursor.json', 'hooks.json']);
});

test('version.js re-exports the same VERSION_FILES', () => {
  assert.equal(REEXPORTED, VERSION_FILES);
});
