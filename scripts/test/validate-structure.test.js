import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { goodRepo, edit, SKILL_MD } from './good-repo.js';
import { run } from './helpers.js';
import { validate } from '../lib/validate.js';
import { SKILLS, USER_INVOKED, SKILL_SECTIONS } from '../lib/rules/structure.js';

const rules = (root, opts) => validate(root, opts).map((f) => f.rule);
const SK = 'skills/aidlc-spec/SKILL.md';
const skillMd = (name, invoked) =>
  SKILL_MD.replace('name: aidlc-spec', `name: ${name}`)
    .replace('Use when testing the validator.\n', `Use when testing the validator.\n${invoked ? 'disable-model-invocation: true\n' : ''}`)
    .replace('Read `references/check.md`.', 'Read.');

test('a good repo has no findings', () => {
  assert.deepEqual(validate(goodRepo()), []);
});

test('the CLI prints path:line: rule-id: message and exits 1 on findings', () => {
  const root = goodRepo(edit(SK, 'name: aidlc-spec', 'name: aidlc-plan'));
  const res = run('validate', [], root);
  assert.equal(res.status, 1);
  assert.match(res.out, /skills\/aidlc-spec\/SKILL\.md:2: name-folder: /);
  assert.equal(run('validate', [], goodRepo()).status, 0);
});

test('frontmatter: missing, unclosed, or without name or description', () => {
  for (const text of [
    SKILL_MD.replace(/^---[\s\S]*?---\n/, ''),
    SKILL_MD.replace('---\n\n# Spec', '\n# Spec'),
    SKILL_MD.replace(/description:.*\n/, ''),
    SKILL_MD.replace(/name:.*\n/, ''),
  ]) {
    assert.ok(rules(goodRepo({ [SK]: text })).includes('frontmatter'));
  }
});

test('frontmatter-yaml: an unquoted value with ": " is reported', () => {
  assert.ok(rules(goodRepo(edit(SK, 'Writes a spec', 'Writes: a spec'))).includes('frontmatter-yaml'));
});

test('skill-md-missing: a skill folder without SKILL.md is reported', () => {
  assert.ok(rules(goodRepo({ 'skills/aidlc-plan/references/a.md': 'x\n' })).includes('skill-md-missing'));
});

test('the framework is exactly twelve skills, five of them user-invoked', () => {
  assert.deepEqual([...SKILLS].sort(), ['aidlc', 'aidlc-build', 'aidlc-deploy', 'aidlc-docs', 'aidlc-explain', 'aidlc-help', 'aidlc-interview', 'aidlc-onboard', 'aidlc-plan', 'aidlc-review', 'aidlc-spec', 'aidlc-spike']);
  assert.deepEqual([...USER_INVOKED].sort(), ['aidlc', 'aidlc-docs', 'aidlc-explain', 'aidlc-onboard', 'aidlc-spike']);
});

test('skill-set: an unknown skill is reported; a missing one only with --complete', () => {
  assert.ok(rules(goodRepo({ 'skills/aidlc-tdd/SKILL.md': skillMd('aidlc-tdd') })).includes('skill-set'));
  assert.ok(!rules(goodRepo()).includes('skill-set'));
  const missing = validate(goodRepo(), { complete: true }).filter((f) => f.rule === 'skill-set');
  assert.equal(missing.length, SKILLS.length - 1);
});

test('guide-skills: the help guide must name every skill', () => {
  const guide = (names) => goodRepo({
    'skills/aidlc-help/SKILL.md': skillMd('aidlc-help'),
    'skills/aidlc-help/references/guide.md': `# Guide\n\n${names.map((n) => `\`${n}\``).join(' ')}\n`,
  });
  assert.ok(!rules(guide(SKILLS)).includes('guide-skills'));
  assert.ok(rules(guide(SKILLS.filter((n) => n !== 'aidlc'))).includes('guide-skills'), '`aidlc-spec` does not count as `aidlc`');
});

test('user-invoked: the flag is required on user-invoked skills and forbidden on the others', () => {
  const at = (name, invoked) => rules(goodRepo({ [`skills/${name}/SKILL.md`]: skillMd(name, invoked) }));
  assert.ok(at('aidlc-spike', false).includes('user-invoked'));
  assert.ok(!at('aidlc-spike', true).includes('user-invoked'));
  assert.ok(at('aidlc-plan', true).includes('user-invoked'));
  assert.ok(!at('aidlc-plan', false).includes('user-invoked'));
});

test('section-order: every one of the eight sections is required', () => {
  for (const s of SKILL_SECTIONS) {
    assert.ok(rules(goodRepo(edit(SK, `## ${s}\n`, '## Something else\n'))).includes('section-order'), s);
  }
});

test('section-order: the sections must be in order', () => {
  const swapped = SKILL_MD.replace('## Purpose', '## TMP').replace('## When to use', '## Purpose').replace('## TMP', '## When to use');
  assert.ok(rules(goodRepo({ [SK]: swapped })).includes('section-order'));
});

test('step-done-when: each step needs a "Done when:" line, and Steps needs a step', () => {
  const found = validate(goodRepo(edit(SK, '**Done when:** it is written.', 'Nothing.'))).filter((f) => f.rule === 'step-done-when');
  assert.equal(found.length, 1);
  assert.match(found[0].message, /2\. Second/);
  const noSteps = SKILL_MD.replace(/## Steps[\s\S]*?(?=## Outputs)/, '## Steps\n\nDo it.\n\n');
  assert.ok(rules(goodRepo({ [SK]: noSteps })).includes('step-done-when'));
});

test('step-done-when: a heading inside a code block is not a step', () => {
  const fenced = SKILL_MD.replace('**Done when:** it is written.', '```md\n### not a step\n```\n\n**Done when:** it is written.');
  assert.ok(!rules(goodRepo({ [SK]: fenced })).includes('step-done-when'));
});

test('no-script: a non-markdown or executable file under skills/ is reported', () => {
  assert.ok(rules(goodRepo({ 'skills/aidlc-spec/run.sh': 'echo\n' })).includes('no-script'));
  const root = goodRepo();
  fs.chmodSync(path.join(root, 'skills/aidlc-spec/references/check.md'), 0o755);
  if (process.platform !== 'win32') assert.ok(rules(root).includes('no-script'));
});

test('agent-format: an agent needs a matching name and a description', () => {
  const A = 'agents/aidlc-reviewer.md';
  assert.ok(rules(goodRepo(edit(A, 'name: aidlc-reviewer', 'name: other'))).includes('agent-format'));
  assert.ok(rules(goodRepo(edit(A, 'description: Reviews a work item in a fresh context.\n', ''))).includes('agent-format'));
});
