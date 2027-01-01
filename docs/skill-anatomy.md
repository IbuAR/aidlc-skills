# Skill anatomy

Every `skills/<name>/SKILL.md` follows this shape. Plain, short sentences.

```markdown
---
name: aidlc-<name>
description: <What it does in one sentence>. Use when <trigger>.
disable-model-invocation: true   # user-invoked skills only
---

# <Title>

## Purpose
## When to use                   ends with **Not for:**
## Inputs / prerequisites
## Steps                         ### N. Title, each ending with **Done when:**
## Outputs
## Constraints / guardrails
## Quality checks / definition of done     - [ ] items
## Examples / references
```

## Folder

```
skills/aidlc-review/
  SKILL.md
  references/quality.md
```

## Rules

- **Naming:** `aidlc-` prefix on every skill but the router, `aidlc`; the folder name equals `name`. The prefix avoids collisions with built-in `/review` and `/plan`.
- **Kinds:** user-invoked skills (`aidlc`, `aidlc-onboard`, `aidlc-spike`, `aidlc-explain`, `aidlc-docs`) carry `disable-model-invocation: true` and are started by a human. The rest are model-invoked by name.
- **Done when:** every step under Steps ends with a `**Done when:**` line that can be checked.
- **Context:** a step that runs in a subagent says so with a `**Context:**` line.
- **References are local:** a skill names only `references/…` files inside its own folder.
- **Shared formats** live in `docs/conventions.md`. Skills are installed without `docs/`, so a skill restates what it needs.
- **No scripts, no stack-specific commands** other than examples.
- **Attribution:** keep the attribution lines for adapted material.
