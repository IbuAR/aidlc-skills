# Conventions

Single source of truth for formats that more than one skill reads or writes. Skills restate only what they need.

## Flow

```txt
aidlc-interview ───────────┐
aidlc-spike ─ findings.md ─┼─→ aidlc-spec → aidlc-plan → aidlc-build → aidlc-review → aidlc-deploy
(direct) ──────────────────┘
```

A human approves the spec, plan, review and `deploy.md`, fix slices outside auto mode, and checkpoints marked `pause: human`. The `aidlc` router shows where a work item is and runs the next step.

| Skill | Kind | Writes |
| --- | --- | --- |
| aidlc (router) | user-invoked | new work folders and branches, `dropped` status; the skill that owns a file records its approval |
| aidlc-interview | model-invoked | nothing (confirmed intent in chat) |
| aidlc-spike | user-invoked | `findings.md` |
| aidlc-spec | model-invoked | `spec.md` |
| aidlc-plan | model-invoked | `plan.md`, `todo.md` |
| aidlc-build | model-invoked | code + tests, `todo.md` ticks; `aidlc-build auto` loops build → review → fix until a necessary gate |
| aidlc-review | model-invoked | `review.md`, fix slices |
| aidlc-deploy | model-invoked | `deploy.md`, main specs, PR, decisions from PR comments |
| aidlc-onboard, aidlc-explain, aidlc-docs | user-invoked | config/context, nothing, docs |
| aidlc-help | model-invoked | nothing (answers about aidlc) |

Model-invoked skills are invoked by name. Where the assistant has no skill-invocation tool, read `<name>/SKILL.md` from the installed skills folder and follow it. User-invoked skills (`disable-model-invocation: true`) are only started by a human.

## Context: where each skill runs

Running the whole lifecycle in one context bloats it, so heavy work runs in fresh subagents and hands back only a short summary. Files on disk are the only handoff between phases.

| Skill / step | Runs in | Returns to main |
| --- | --- | --- |
| aidlc router, aidlc-interview, aidlc-spec, gates, aidlc-deploy | main conversation | n/a (needs the human) |
| aidlc-spike steps 2–5 | subagent | Answer, Recommendation, `findings.md` path |
| aidlc-plan steps 1–5 | subagent | slice list with checkpoint pauses |
| aidlc-build, each item | fresh subagent per item | done + commit SHA, awaiting human, or blocked + reason |
| aidlc-review steps 1–6 | own subagent (`aidlc-reviewer` where available) | verdict, counts per area, worst finding per area |
| CI failure diagnosis in deploy watch | subagent | cause + proposed fix slice |

- A subagent gets only the work folder path and the ids it needs; it reads the rest from disk.
- The main conversation never holds diffs, test logs or code read for a phase.
- A subagent can't wait for the human: it returns "awaiting human" with evidence, and the main conversation asks.
- Without subagents, run the step inline, or start a fresh session and run `aidlc next`; everything resumes from disk.
- The reviewer never runs in the context that built the code.

**Models.** `models.<assistant>.<step>` in the config picks the model for a step. Each assistant reads only its own block; a missing block or step means the session's model.

- Work that runs in a subagent (spike, plan, each build item, review, CI diagnosis in deploy) starts that subagent on the step's model. Fix slices use `build`.
- Work in the main conversation (interview, spec, the rest of deploy) can't switch model from a skill. The router names the configured model in one line, and doesn't wait.
- If the model can't be used for a subagent, the skill says so and runs on the current model, or offers a fresh session on the configured one. `aidlc-build auto` says so once before it starts and never stops for it.
- Skills carry no `model` frontmatter, and neither does the `aidlc-reviewer` agent: names differ between assistants, and the choice belongs to the project.

## Every `SKILL.md`

Frontmatter (`name`, `description`, `disable-model-invocation: true` for user-invoked), then these sections in order: Purpose · When to use (with "Not for") · Inputs / prerequisites · Steps (numbered, each ends with **Done when:**) · Outputs · Constraints / guardrails · Quality checks / definition of done · Examples / references. Checklists a skill needs live in its own `references/` folder.

## Repository layout

```txt
.aidlc/
  aidlc-config.json      # aidlc-onboard
  context.md             # aidlc-onboard: project map + test baseline
  work/
    <YYYY-MM-DD>-<slug>/ # one folder per work item; committing it is up to the human
      findings.md        # aidlc-spike
      spec.md            # aidlc-spec (+ Decisions from aidlc-deploy watch)
      plan.md, todo.md   # aidlc-plan; todo ticked by aidlc-build
      review.md          # aidlc-review
      deploy.md          # aidlc-deploy
  specs/
    <domain>/spec.md     # main spec: how the system behaves today; written only by aidlc-deploy, committed
.aidlcignore             # secrets / never-edit paths
```

**Finished work.** A work folder is finished when `deploy.md` is `done`, or when `spec.md` or `findings.md` is `dropped` (set by `aidlc drop`). It stays where it is, and skills ignore it unless the human points at it, so old specs and plans can't leak into new work. An `archive/` folder left by an earlier version is ignored too.

## Artifact frontmatter

```yaml
---
work: 2026-12-07-password-reset
artifact: spec        # findings | spec | plan | todo | review | deploy
status: draft         # draft | approved | done | dropped
updated: 2026-12-07
---
```

`review.md` adds `verdict: approve | changes-requested`, `round: <n>` (reviews since the human last decided on one; at `loop.maxAttempts` auto mode stops) and `head: <sha>` (the code commit it reviewed). A finding that needs `aidlc-spec` or `aidlc-plan` is marked `needs: spec change` or `needs: plan change`, then `(handed over)` once the human sends it on. `plan.md` may carry `replan: <reason>`, set by aidlc-spec when an approved spec changes. `deploy.md` adds `method: pr | command` and `pr: <url>`.

Only a human approves. Whoever receives the explicit "approve" sets `status: approved` and bumps `updated`, on disk.

**Committing aidlc files is up to the human.** No skill commits anything under `.aidlc/work/` on its own: drafts, approvals, ticks, checkpoint evidence, `review.md` and `deploy.md` stay on disk until the human commits them. Clean-tree checks look only at code: `git status --short -- . ':(exclude).aidlc/work'`. Slice commits hold only code and tests. `aidlc-deploy` asks once, before shipping, whether to commit the work folder into the PR.

## `spec.md`: open questions and Decisions

Every open question carries a recommendation. The spec can't be approved while any question is unresolved. The human resolves each one in one of three ways, and the result moves to `## Decisions`:

```markdown
## Open questions
- Q2: Should reset links be single-use? · recommend: yes (replay risk)

## Decisions
- D1 (Q1): Links expire after 1 hour · accepted recommendation · 2026-12-07
- D2 (Q3): Rate limit per IP, not per email · chose alternative · 2026-12-07
- D3 (Q4): SMS reset · ignored: not in scope this quarter · 2026-12-07
- D4 (PR #42 comment by a reviewer): Return 202 for unknown emails too · accepted, → T9 · 2026-12-09
```

PR review comments handled by `aidlc-deploy watch` are recorded here the same way, with the PR comment as the source. Appending a Decision the human chose, or updating `## Spec changes` to match it, doesn't send an approved spec back to `draft`; any other change does.

## Main specs and `## Spec changes`

`.aidlc/specs/<domain>/spec.md` describes how the system behaves today, one file per domain (a feature area such as `auth`). Domains grow with the work: no skill writes requirements for behaviour a work item didn't touch. The code is the truth; `aidlc-spec` raises any mismatch it finds.

```markdown
# Spec: auth
## Purpose
How people prove who they are and recover access.
## Requirements
### Reset link expiry
Reset links expire after 1 hour.
- Given a link older than 1 hour, when it's opened, then it's rejected
```

A work item's `spec.md` carries the delta, or `none` with a reason:

```markdown
## Spec changes
### auth
- ADDED **Reset link expiry**: Reset links expire after 1 hour.
  - Given a link older than 1 hour, when it's opened, then it's rejected
- MODIFIED **Failed sign-in**: Five failed sign-ins lock the account for 15 minutes. (was: 10 failed sign-ins)
  - Given 5 failed sign-ins, when a sixth is tried, then it's refused
- REMOVED **Security questions** (replaced by reset links)
```

- A requirement's name is unique in its domain and is what the merge matches on. `MODIFIED` gives the complete new text.
- `aidlc-spec` writes the delta, `aidlc-review` checks the code against it, and `aidlc-deploy` merges it on the work item's branch after the human approves `deploy.md`, before the PR opens. Code and spec ship in one PR.
- The merge starts from the main spec at the merge base with the default branch, so repeating it (after PR comments) gives the same result.
- If the default branch changed the same domain meanwhile, it's merged into the work branch first and review runs again. If it changed the same requirement, the human decides which behaviour is right.

## `todo.md`: slices and checkpoints

```markdown
- [ ] **T1: User can request a reset link** · depends: none · attempts: 0
  - What: adds the reset-request endpoint, which queues a reset email for known accounts.
  - Files likely touched: `src/routes/password-reset.*`, `src/mail/reset-email.*`, `tests/password-reset.*`
  - Acceptance:
    - [ ] POST /password-reset with a known email returns 202 and queues one email
  - Done when:
    - [ ] red: failing test written and seen failing
    - [ ] green: no new failures in test, lint, typecheck against the baseline
    - [ ] runtime: `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3000/password-reset -d '{"email":"a@b.c"}'` prints 202
    - [ ] commit: `feat(T1): user can request a reset link`

- [ ] **CP1: Reset flow works end to end** · after: T1, T2, T3 · pause: human (first end-to-end path; token handling is risk.high)
  - Validate:
    - [ ] full checks: no new failures in build, test, lint, typecheck against the baseline
    - [ ] spec criteria 1–3: request link → open link → set password, via `<command or manual steps>`; expect login with the new password to succeed
```

- `What:` is one line saying what the slice adds or changes. `Files likely touched:` lists the files or globs the builder should open first; it's a starting point, not a limit.
- `depends:` is `none` or comma-separated ids. File order is build order; the next ready item is the first unticked one whose `depends`/`after` items are all ticked and which isn't blocked.
- **Refactor slices** (no behaviour change) use commit type `refactor` and `red: n/a (refactor), covered by <named tests>`.
- `runtime:` only on slices that change observable behaviour. Human-only checks: `runtime: manual: <check>, expect <result>`.
- **Checkpoints** validate everything built so far against the spec criteria covered so far. `pause: human (<reason>)` only where strongly required: public contract change, data migration, `risk.high` path, UX judgement, first end-to-end path. Otherwise `pause: skipped (<reason>)`. The last item in `todo.md` is always a checkpoint.
- Failures: `attempts` counts failed build attempts, each adds `- attempt <k>: <reason>`. At `loop.maxAttempts`, or when an item can't be built as written, append `· blocked: <reason>`. A human clears it.
- aidlc-build sets `todo.md` `status: done` when it ticks the last item. aidlc-review and aidlc-deploy set it back to `draft` when they append fix slices; the human approves them. In auto mode, aidlc-review sets it to `approved` instead, because starting `aidlc-build auto` approves fix slices for Critical and Required findings. The loop hands back to the human at an `approve` verdict, a `needs:` finding, or review round `loop.maxAttempts`.

**Baseline rule.** "Pass" means no new failures against the baseline in `.aidlc/context.md`. With no baseline, every failure counts. Empty commands are skipped and reported.

## `aidlc-config.json`

```json
{
  "version": 2,
  "commands": { "install": "", "build": "", "test": "", "testFocused": "", "lint": "", "typecheck": "", "run": "" },
  "loop": { "maxAttempts": 3 },
  "deploy": { "method": "pr", "command": "", "healthCheck": "" },
  "commandSafety": { "requireApproval": ["rm -rf", "git reset --hard", "git push --force", "git push --delete", "git push --mirror", "git push --all", "git push --no-verify", "git commit --no-verify", "git clean -fd", "git branch -D"] },
  "permissions": { "allow": [], "deny": [] },
  "contracts": [],
  "risk": { "high": [] },
  "models": {}
}
```

- `version` is the setup version: which setup changes a repo has had, not the release number. A missing value counts as 1. `aidlc` mentions a repo that is behind and carries on; `aidlc-onboard update` applies what's missing from its `references/setup-changes.md` and raises the number.
- `testFocused` uses `{target}`. `run` starts the app in the foreground; skills start it in the background.
- `deploy.method`: `pr` (open a PR; CI/CD deploys after a human merges) or `command` (run `deploy.command` after explicit approval, and only after the branch is merged or on the human's explicit "deploy from branch", with the reason logged in `deploy.md`). `healthCheck` is a command or URL to confirm the deploy.
- A rule matches a command's opening words, and its flags in any order or spelling (`git push --force` also matches `git push origin x -f`). `allow`: meant to run unattended; nothing enforces it, so your assistant's own permission prompts still apply. `requireApproval`: ask every time. `deny`: never run. A push to the default branch always asks.
- `.aidlcignore` lists content the assistant never reads or writes.
- `contracts` entries: `{ "type": "openapi | protobuf | graphql | jsonschema | webhook | package | cli", "path": "", "note": "" }`, public-facing only.
- `models`: `{ "<assistant>": { "<step>": "<model>" } }`, collected by `aidlc-onboard`. `<assistant>` is its `npx skills` agent name (`claude-code`, `codex`, `cursor`). Steps: `spike`, `interview`, `spec`, `plan`, `build`, `review`, `deploy`. `<model>` is a name that assistant accepts when it starts a subagent.

## Git

- Branch per work item, named from the kind of change: `feat/<slug>` or `fix/<slug>`. The slug is the part of the work folder name after the date. Spikes use `spike/<slug>` and docs-only work uses `docs/<slug>`. Parallel work items run in separate git worktrees.
- Never rewrite history, never `--no-verify`, stage by path. No skill merges a PR, and no skill commits `.aidlc/work/` unless the human says so. `aidlc-deploy` commits `.aidlc/specs/` once `deploy.md` is approved.
- Spike code stays on local `spike/<slug>` and is never merged.
