# Guide

aidlc-skills is a language-agnostic workflow for coding assistants, shipped as Agent Skills. A human approves each stage, code is built test-first in small slices, and review runs in a fresh context.

## Flow

```txt
interview / spike / direct → spec → plan → build → review → deploy
```

A work item starts with `aidlc new <slug>`. `aidlc` says where it is, `aidlc next` runs the next step, and `aidlc loop` builds and reviews until a gate needs you.

## Skills

| Skill | Started by | Does |
| --- | --- | --- |
| `aidlc` | you | Where a work item is, approvals, dropping, next step |
| `aidlc-onboard` | you | Config, project context and test baseline, once per repo; `update` after updating aidlc |
| `aidlc-spike` | you | One question on a throwaway branch → `findings.md` |
| `aidlc-explain` | you | Explains the project's code |
| `aidlc-docs` | you | Writes or improves docs, checked against the code |
| `aidlc-interview` | assistant | Confirms intent before a spec |
| `aidlc-spec` | assistant | Intent → approved `spec.md` |
| `aidlc-plan` | assistant | `spec.md` → `plan.md`, `todo.md` |
| `aidlc-build` | assistant | Test-first slices; `auto` loops build → review → fix |
| `aidlc-review` | assistant | Fresh-context review → `review.md`, fix slices |
| `aidlc-deploy` | assistant | Spec changes → main specs; PR or deploy command → `deploy.md` |
| `aidlc-help` | you or assistant | Questions about aidlc itself |

"You" means only a person can start it. Skills run by their own names. With the Claude Code plugin, add its prefix, e.g. `/aidlc-skills:aidlc-onboard`.

## Gates

The human approves the spec, the plan, fix slices, the review, `deploy.md`, and any checkpoint marked `pause: human`. A deploy command needs its own approval. Starting `aidlc loop` approves fix slices for Critical and Required findings, and nothing else.

## Files in a project

```txt
.aidlc/
  aidlc-config.json      commands, safety rules, contracts, risky paths, models
  context.md             project map and test baseline
  work/<date>-<slug>/    findings.md, spec.md, plan.md, todo.md, review.md, deploy.md
  specs/<domain>/spec.md how the system behaves today
.aidlcignore             content the assistant never reads or writes
```

A work item is finished when `deploy.md` is `done`, or its spec or findings are `dropped`.

## Assistants

Skills install anywhere that reads Agent Skills. Plugin installs (Claude Code, Codex, Copilot CLI, Cursor, Antigravity; OpenCode through its plugin) add two safety hooks and, except on Codex, the `aidlc-reviewer` agent. Not every assistant has been tried live.

## Where work runs

The router, interview, spec, gates and deploy run in the main conversation. Spike experiments, plan drafting, each build item and review run in subagents. Files on disk are the only handoff. `models.<assistant>.<step>` in the config picks a model per step.

## Need X, read Y

| Need | Read |
| --- | --- |
| Which step comes next; gate conditions | `aidlc` steps 2–3 |
| Config keys, safety rules, baseline | `aidlc-onboard` |
| Updating a repo's setup after an aidlc update | `aidlc-onboard` step 9 |
| `spec.md` format, open questions, decisions, spec changes | `aidlc-spec` |
| `todo.md` format, slice sizes, checkpoints | `aidlc-plan` |
| TDD steps, failures and retries, auto mode stops | `aidlc-build` |
| Severities, verdict, review rounds | `aidlc-review` |
| Main spec merge, PR comments, closing a work item | `aidlc-deploy` |

## Example questions

- Which skill do I start with?
- Why did `aidlc loop` stop?
- How does a fix from a PR comment get built?
- Why does review run in a separate context?
- How do I use a different model for review?
- I updated aidlc. What do I do in my repos?
