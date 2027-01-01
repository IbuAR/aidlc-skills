import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo } from './good-repo.js';
import { validate } from '../lib/validate.js';

const M = '.claude-plugin/marketplace.json';
const plug = '{"name":"a","version":"0.1.0"}';
const base = { 'plugin.json': plug, '.claude-plugin/plugin.json': plug, '.codex-plugin/plugin.json': plug };
const cat = (over = {}, entry = {}) =>
  JSON.stringify({ name: 'm', owner: { name: 'o' }, plugins: [{ name: 'a', source: './', ...entry }], ...over });
const rules = (file) => validate(goodRepo({ ...base, [M]: file })).map((f) => f.rule);

test('a correct catalog has no findings', () => {
  assert.deepEqual(rules(cat()), []);
});

test('marketplace-shape: missing owner, empty or duplicate plugins', () => {
  assert.deepEqual(rules(cat({ owner: undefined })), ['marketplace-shape']);
  assert.deepEqual(rules(cat({ plugins: [] })), ['marketplace-shape']);
  assert.ok(rules(cat({ plugins: [{ name: 'a', source: './' }, { name: 'a', source: './' }] })).includes('marketplace-shape'));
});

test('marketplace-plugin: no entry for the plugin, or a source other than "./"', () => {
  assert.deepEqual(rules(cat({ plugins: [{ name: 'other', source: './' }] })), ['marketplace-plugin']);
  assert.deepEqual(rules(cat({}, { source: './x' })), ['marketplace-plugin']);
});

test('marketplace-version: a pinned version must match plugin.json', () => {
  assert.deepEqual(rules(cat({}, { version: '0.1.0' })), []);
  assert.deepEqual(rules(cat({}, { version: '9.9.9' })), ['marketplace-version']);
});

test('an unparseable catalog is reported once, as manifest-json', () => {
  assert.deepEqual(rules('{ nope'), ['manifest-json']);
});
