import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo } from './good-repo.js';
import { validate } from '../lib/validate.js';

const ONBOARD = 'skills/aidlc-onboard/SKILL.md';
const CHANGES = 'skills/aidlc-onboard/references/setup-changes.md';
const CONVENTIONS = 'docs/conventions.md';
const ROUTER = 'skills/aidlc/SKILL.md';

const config = (v) => `# A\n\n\`\`\`json\n{\n  "version": ${v},\n  "commands": {}\n}\n\`\`\`\n`;
const router = (v) => `# A\n\nThe current setup version is ${v}.\n`;
const changes = (...versions) => `# Setup changes\n\n${versions.map((v) => `## Version ${v}\n\n- x\n`).join('\n')}`;
const GOOD = { [ONBOARD]: config(3), [CONVENTIONS]: config(3), [ROUTER]: router(3), [CHANGES]: changes(3, 2) };
const found = (over = {}) => validate(goodRepo({ ...GOOD, ...over })).filter((f) => f.rule === 'setup-version').map((f) => f.path);

test('setup-version: matching copies have no findings', () => {
  assert.deepEqual(found(), []);
});

test('setup-version: a copy that differs from the onboard template is reported', () => {
  assert.deepEqual(found({ [CONVENTIONS]: config(2) }), [CONVENTIONS]);
  assert.deepEqual(found({ [ROUTER]: router(2) }), [ROUTER]);
  assert.deepEqual(found({ [CHANGES]: changes(4, 3, 2) }), [CHANGES]);
});

test('setup-version: raising only the onboard template reports every other copy', () => {
  assert.deepEqual(found({ [ONBOARD]: config(4) }).sort(), [CONVENTIONS, ROUTER, CHANGES].sort());
});

test('setup-version: a copy with no number is reported', () => {
  assert.deepEqual(found({ [ONBOARD]: '# A\n' }), [ONBOARD]);
  assert.deepEqual(found({ [CONVENTIONS]: '# A\n' }), [CONVENTIONS]);
  assert.deepEqual(found({ [ROUTER]: '# A\n' }), [ROUTER]);
});

test('setup-version: a missing change list, or a version missing from it, is reported', () => {
  assert.deepEqual(found({ [CHANGES]: null }), [CHANGES]);
  assert.deepEqual(found({ [CHANGES]: changes(3) }), [CHANGES]);
});

test('setup-version: a repo without the onboard skill is left alone', () => {
  assert.deepEqual(found({ [ONBOARD]: null, [CHANGES]: null }), []);
});
