# AGENTS.md — aidlc-skills

aidlc-skills is a language-agnostic agentic workflow framework, shipped as Agent Skills for any coding assistant.
Workflow: Interview or Spike → Spec → Plan → Build → Review → Deploy. Formats: `docs/conventions.md`.

## Repo layout

```
skills/       one folder per skill, with its own references/ (the only folder `npx skills` installs)
agents/       the aidlc-reviewer subagent
hooks/        command-safety and aidlc-ignore: checks, per-assistant adapters, OpenCode plugin
scripts/      contributor tooling only
docs/         conventions and contributor docs
.claude-plugin/ .codex-plugin/ .cursor-plugin/ .antigravity-plugin/
plugin.json hooks.json package.json   thin per-assistant adapters
```

## Hard rules

1. **Skills are the source of truth for behaviour.** The agent and adapters only point at skills.
2. **No scripts inside `skills/`.** Installed skills are markdown only. Scripts live in `scripts/` and are for contributors.
3. **A skill owns its checklists** in `skills/<name>/references/`. There is no shared copy step.
4. **Every skill follows the eight sections** in `docs/skill-anatomy.md`, and every step ends with `Done when:`.
5. **Language-agnostic.** No stack-specific commands in skills, other than examples. Repo commands come from `.aidlc/aidlc-config.json`, written by `aidlc-onboard`.
6. **Never run a command listed in `commandSafety.requireApproval` without explicit human approval**, and never one in `permissions.deny`.
7. **Only a human approves.** On approval a skill records it and offers the next step in one line; only `aidlc-build auto` runs phases on its own, and starting it approves fix slices for blocking review findings, never the review itself. The reviewer never runs in the context that built the code.

## Skills

| Skill | Kind | Purpose |
| --- | --- | --- |
| `aidlc` | user-invoked | Router: where a work item is, approvals, dropping, next step |
| `aidlc-onboard` | user-invoked | Config, project context and test baseline; `update` adds what a newer aidlc brings |
| `aidlc-spike` | user-invoked | One question on a throwaway branch → `findings.md` |
| `aidlc-explain` | user-invoked | Explain a project, module or flow, in the conversation |
| `aidlc-docs` | user-invoked | Write or improve docs, checked against the code |
| `aidlc-help` | model-invoked | Questions about aidlc itself: what, how and why |
| `aidlc-interview` | model-invoked | Confirm intent before a spec |
| `aidlc-spec` | model-invoked | Intent → approved `spec.md` |
| `aidlc-plan` | model-invoked | `spec.md` → `plan.md`, `todo.md` |
| `aidlc-build` | model-invoked | TDD per slice; `auto` loops build → review → fix until a necessary gate |
| `aidlc-review` | model-invoked | Fresh-context review → `review.md`, fix slices |
| `aidlc-deploy` | model-invoked | Spec changes → main specs; PR or deploy command → `deploy.md` |

## Working on this repo

- Adding or changing a skill: follow `docs/skill-anatomy.md` and `docs/conventions.md`.
- Changing what `aidlc-onboard` writes or wires: add it to `skills/aidlc-onboard/references/setup-changes.md` and raise the setup version (`docs/versioning.md`).
- Changing a design decision: update `skills/aidlc-help/references/design.md` in the same PR. Add a new skill to its `guide.md`.
- Commit messages follow Conventional Commits (`docs/commits.md`); CI checks every commit in a PR with `scripts/check-commits`.
- Before committing: run `scripts/validate` (static checks) and `node --test scripts/test/*.test.js`.
- Releasing: never edit manifest versions by hand. The `release` workflow opens a release PR from the commit types; merging it tags and publishes (`docs/versioning.md`).

## Docs

- `docs/conventions.md` — flow, context split, `.aidlc/` layout, artifact formats, config, git
- `docs/skill-anatomy.md` — SKILL.md format and naming
- `docs/packaging.md` — adapters and install paths
- `docs/commits.md` — Conventional Commits rules and how types map to version bumps
- `docs/versioning.md` — one bundle semver, changelog, release workflow, marketplace
