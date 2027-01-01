import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo } from './good-repo.js';
import { validate } from '../lib/validate.js';

const found = (files) => validate(goodRepo(files)).filter((f) => f.rule === 'retired-name');
const PLACES = ['skills/aidlc-spec/references/check.md', 'agents/aidlc-reviewer.md', 'hooks/command-safety', 'docs/a.md', 'README.md', 'AGENTS.md'];

test('retired-name: a leftover from the old framework is reported wherever it would ship', () => {
  for (const rel of PLACES) assert.equal(found({ [rel]: 'x\nsee progress.md\n' })[0]?.line, 2, rel);
});

test('retired-name: each retired name', () => {
  for (const s of ['progress.md', 'aidlc-define', 'aidlc-ship', 'aidlc-quality', 'aidlc-tdd', 'aidlc-debug', 'aidlc-simplify', 'aidlc-secure', 'aidlc-perf', '.aidlc/context/commands.md', 'aidlc/<slug>']) {
    assert.equal(found({ 'docs/a.md': `${s}\n` }).length, 1, s);
  }
});

test('retired-name: current names and the changelog are allowed', () => {
  assert.deepEqual(found({ 'docs/a.md': '.aidlc/context.md .aidlc/work/<slug> feat/<slug> aidlc-spec\n' }), []);
  assert.deepEqual(found({ 'CHANGELOG.md': 'removed progress.md\n' }), []);
});
