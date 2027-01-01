import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo } from './helpers.js';
import { verifyInstall } from '../lib/install-check.js';

const SKILL = (links) => `---\nname: aidlc-x\ndescription: X. Use when y.\n---\n\n${links}\n`;

test('a self-contained installed skill has no findings', () => {
  const dir = makeRepo({
    '.claude/skills/aidlc-x/SKILL.md': SKILL('See `agents/p.md` and `references/c.md` and `templates/t.md`.'),
    '.claude/skills/aidlc-x/agents/p.md': '# p\n',
    '.claude/skills/aidlc-x/references/c.md': '# c\n',
    '.claude/skills/aidlc-x/templates/t.md': '# t\n',
  });
  assert.deepEqual(verifyInstall(dir), []);
});

test('a link whose file was not installed is reported as dangling', () => {
  const dir = makeRepo({ '.claude/skills/aidlc-x/SKILL.md': SKILL('See `references/c.md`.') });
  const found = verifyInstall(dir);
  assert.equal(found.length, 1);
  assert.equal(found[0].rule, 'install-dangling');
  assert.match(found[0].message, /references\/c\.md/);
});

test('a script that was installed inside a skill is reported', () => {
  const dir = makeRepo({ '.claude/skills/aidlc-x/SKILL.md': SKILL('Nothing.'), '.claude/skills/aidlc-x/run.sh': 'echo\n' });
  assert.deepEqual(verifyInstall(dir).map((f) => f.rule), ['install-script']);
});

test('no installed skills is itself a finding', () => {
  assert.deepEqual(verifyInstall(makeRepo({ 'README.md': 'x' })).map((f) => f.rule), ['install-empty']);
});

test('symlinked installs are followed', () => {
  const dir = makeRepo({ 'store/aidlc-x/SKILL.md': SKILL('See `references/c.md`.'), 'store/aidlc-x/references/c.md': '# c\n' });
  const fs = await_fs();
  fs.mkdirSync(`${dir}/.agents/skills`, { recursive: true });
  fs.symlinkSync(`${dir}/store/aidlc-x`, `${dir}/.agents/skills/aidlc-x`);
  assert.deepEqual(verifyInstall(`${dir}/.agents`), []);
});

import fsModule from 'node:fs';
function await_fs() { return fsModule; }

test('install-missing: a skill in the source that was not installed is reported', () => {
  const dir = makeRepo({ '.claude/skills/aidlc-x/SKILL.md': SKILL('Nothing.') });
  const found = verifyInstall(dir, { expected: ['aidlc-x', 'aidlc-plan'] });
  assert.deepEqual(found.map((f) => f.rule), ['install-missing']);
  assert.match(found[0].message, /aidlc-plan/);
  assert.deepEqual(verifyInstall(dir, { expected: ['aidlc-x'] }), []);
});
