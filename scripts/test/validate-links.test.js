import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo, edit } from './good-repo.js';
import { validate } from '../lib/validate.js';

const rules = (root) => validate(root).map((f) => f.rule);
const REF = 'skills/aidlc-spec/references/check.md';

test('link-unresolved: a named reference must exist inside the skill', () => {
  assert.ok(rules(goodRepo({ [REF]: null })).includes('link-unresolved'));
});

test('link-unresolved: a reference file is checked too', () => {
  assert.ok(rules(goodRepo(edit(REF, '- [ ] One.', '- [ ] See `references/nope.md`.'))).includes('link-unresolved'));
});

test('link scanning ignores longer paths', async () => {
  const { linkRegex } = await import('../lib/links.js');
  assert.equal([...'a/references/x.md'.matchAll(linkRegex(['references']))].length, 0);
  assert.equal([...'see references/x.md'.matchAll(linkRegex(['references']))].length, 1);
});
