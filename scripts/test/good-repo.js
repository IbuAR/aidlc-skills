// A minimal repo that passes every validate rule. Tests break exactly one thing in it.
import { makeRepo } from './helpers.js';

export const SKILL_MD = `---
name: aidlc-spec
description: Writes a spec for the validator tests. Use when testing the validator.
---

# Spec

## Purpose

Text.

## When to use

- Text.

## Inputs / prerequisites

- Text.

## Steps

### 1. First

Read \`references/check.md\`.

**Done when:** it is read.

### 2. Second

**Done when:** it is written.

## Outputs

- A file.

## Constraints / guardrails

- A limit.

## Quality checks / definition of done

- [ ] Checked.

## Examples / references

- None.
`;

export const AGENT_MD = `---
name: aidlc-reviewer
description: Reviews a work item in a fresh context.
---

# Reviewer

Follow the \`aidlc-review\` skill.
`;

export const GOOD_FILES = {
  'AGENTS.md': '# Agents\n\nFormats live in docs.\n',
  'skills/aidlc-spec/SKILL.md': SKILL_MD,
  'skills/aidlc-spec/references/check.md': '# Check\n\n- [ ] One.\n',
  'agents/aidlc-reviewer.md': AGENT_MD,
};

/** Build a good repo with overrides. A null override deletes the file. */
export function goodRepo(overrides = {}) {
  const files = { ...GOOD_FILES, ...overrides };
  for (const k of Object.keys(files)) if (files[k] === null) delete files[k];
  return makeRepo(files);
}

/** Replace text in a good file: edit('skills/aidlc-spec/SKILL.md', 'old', 'new'). */
export function edit(rel, from, to) {
  const src = GOOD_FILES[rel];
  if (!src.includes(from)) throw new Error(`fixture text not found: ${from}`);
  return { [rel]: src.replace(from, to) };
}
