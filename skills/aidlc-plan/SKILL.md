---
name: aidlc-plan
description: Breaks an approved spec into plan.md (approach, decisions, risks) and todo.md (ordered vertical slices with acceptance criteria and done-when checklists, plus checkpoints that validate the work built so far). Use when a spec is approved and needs implementable tasks, when work feels too large to start, or when the spec changed or a slice can't be built as planned (re-plan).
---

# Plan

## Purpose

Turn an approved `spec.md` into a build plan that `aidlc-build` runs item by item: `plan.md` says how, and `todo.md` lists small vertical slices in build order, with checkpoints at milestones that validate everything built so far.

## When to use

- The spec is approved and there is no `todo.md` yet.
- Re-plan: the spec was revised after planning, or `aidlc-build` reported that a slice can't be built as planned.

**Not for:** writing the spec (use `aidlc-spec`) or writing code.

## Inputs / prerequisites

- `spec.md` with `status: approved`. If it isn't approved, stop and say so.
- `.aidlc/aidlc-config.json` (`commands`, `contracts`, `risk.high`), and `.aidlc/context.md` if present (port, seed data, baseline).
- The code in the affected area. Ignore a finished work folder (`deploy.md` `done`, or `spec.md`/`findings.md` `dropped`).

## Steps

**Context:** where the assistant supports subagents, steps 1–5 run in a fresh subagent given only the work folder path. It reads the code, writes the drafts, and returns the slice list (id, title, depends, checkpoint pauses with reasons). The main conversation presents that list and handles step 6. Without subagents, run inline. **Model:** start the subagent on `models.<assistant>.plan` from `.aidlc/aidlc-config.json` when it's set (`<assistant>` is the one you're running in, e.g. `claude-code`); otherwise keep the session's model. If the assistant can't use that model for a subagent, say so and run on the current one, or offer a fresh session on that model running `aidlc next`; the summary names the model used instead.

### 1. Read the spec and the code

Read the spec, then the code each implementation decision touches. Note patterns to follow and any refactor that would make the change easier ("make the change easy, then make the easy change").

**Done when:** every implementation decision maps to the code it touches.

### 2. Slice vertically and order

Draft the dependency graph (data → logic → interface → client, or the project's equivalent) and flag anything touching `contracts` or `risk.high`. Then cut slices that each deliver one narrow, complete path through every layer and leave the build green.

- **Size:** about 1–5 files, at most 3 acceptance criteria, fits one fresh context. Split anything with "and" in its title or touching two independent subsystems.
- **Refactor slices:** prefactoring and wide mechanical changes use expand → migrate in batches → contract, each its own `refactor` slice.
- **Order:** by dependency; among ready slices, prefactoring first, then high-risk and unknown ones.

**Done when:** every user story and success criterion maps to at least one slice, and every slice meets the size rule.

### 3. Write each slice's checklist

- `What:` one line saying what the slice adds or changes.
- `Files likely touched:` the files or globs to open first, found while reading the code in step 1, including the test files. A fresh builder starts from this list.
- Acceptance criteria are observable behaviour at one of the spec's agreed seams, without file paths.
- `Done when` always has red, green and commit. Refactor slices use `red: n/a (refactor), covered by <named tests>`.
- Add `runtime:` when the slice changes observable behaviour, built from `commands.run` and `context.md`; prefer a check the agent can run. Human-only: `runtime: manual: <check>, expect <result>`.
- `depends:` is `none` or comma-separated ids.

**Done when:** every slice has a `What:` line, a file list, acceptance criteria, a complete `Done when` list and its dependencies.

### 4. Place checkpoints

Put a checkpoint after each milestone: a user story finished end to end, a risky group done, or the first full path through the system. Not after every slice; typically every 2–5 slices. The last item in `todo.md` is always a checkpoint.

Each checkpoint lists, under `Validate`:

- **full checks:** build, test, lint, typecheck with no new failures against the baseline;
- **cumulative behaviour:** the spec success criteria covered so far, each with the command or manual steps and the expected result.

Set the pause:

- `pause: human (<reason>)` only when strongly required: a public contract change, a data migration, a `risk.high` path, UX that needs judgement, or the first end-to-end path.
- Otherwise `pause: skipped (<reason>)`, e.g. "internal refactor covered by existing tests".

**Done when:** every slice is followed, directly or later, by a checkpoint, and every checkpoint has a pause with a reason.

### 5. Write the files, present, stop

**Re-plan** (a `todo.md` exists): keep ticked items exactly as written; never renumber or reuse ids; edit, split or remove only unticked items, resetting their `attempts` and clearing `blocked`. A ticked slice whose behaviour must change gets a new slice.

Write `plan.md` and `todo.md` with `status: draft` (on a re-plan, remove the `replan:` field). Present the list (id, title, depends; each checkpoint with its pause and reason), or return it to the main conversation if you're a subagent, then ask whether the granularity, dependencies and checkpoint pauses are right. End your turn.

**Done when:** both files are written as draft, the list is presented, and your turn has ended.

### 6. On the user's reply

On an explicit approval, set both files to `approved` and bump `updated`. Committing them is up to the user. Then offer the next step in one line (`aidlc next`). Don't run it. On changes, revise and repeat step 5.

**Done when:** the plan is approved, or revised and presented again.

## Outputs

`plan.md`:

```markdown
---
work: 2026-12-07-password-reset
artifact: plan
status: draft
updated: 2026-12-07
---
# Plan: <title>

## Approach            (2–5 lines)
## Decisions           (choices and why; ADR candidates flagged)
## Dependency graph
## Contracts and risk  (contract entries and risk.high paths touched, and how each is handled)
## Checkpoints         (CP id · after · pause and reason)
## Parallel work       (independent branches that share no module; run one in parallel as its own work item in its own worktree)
## Risks and mitigations
```

`todo.md`:

```markdown
---
work: 2026-12-07-password-reset
artifact: todo
status: draft
updated: 2026-12-07
---
# Todo: <title>

- [ ] **T1: User can request a reset link** · depends: none · attempts: 0
  - What: adds the reset-request endpoint, which queues a reset email for known accounts.
  - Files likely touched: `src/routes/password-reset.*`, `src/mail/reset-email.*`, `tests/password-reset.*`
  - Acceptance:
    - [ ] POST /password-reset with a known email returns 202 and queues one email
    - [ ] Unknown email also returns 202 and queues nothing
  - Done when:
    - [ ] red: failing test written and seen failing
    - [ ] green: no new failures in test, lint, typecheck against the baseline
    - [ ] runtime: `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3000/password-reset -d '{"email":"a@b.c"}'` prints 202
    - [ ] commit: `feat(T1): user can request a reset link`
- [ ] **T2: User can set a new password from the link** · depends: T1 · attempts: 0
  - …
- [ ] **CP1: Reset flow works end to end** · after: T1, T2 · pause: human (first end-to-end path; token handling is risk.high)
  - Validate:
    - [ ] full checks: no new failures in build, test, lint, typecheck against the baseline
    - [ ] criteria 1–2: request a link for a seeded user, open it, set a password; expect login with the new password to succeed
```

## Constraints / guardrails

- This skill writes only `plan.md` and `todo.md`.
- Every slice leaves the build green. If it can't, it's two slices or an expand–contract sequence.
- Slices within a work item are built one after another on its branch, `feat/<slug>` or `fix/<slug>`.

## Quality checks / definition of done

- [ ] Every user story and success criterion maps to at least one slice and is validated by a checkpoint.
- [ ] Every slice has a `What:` line and `Files likely touched:`.
- [ ] No slice has more than 3 acceptance criteria or "and" in its title.
- [ ] Every slice that changes runtime behaviour has a concrete `runtime:` item.
- [ ] Every checkpoint has full checks, cumulative behaviour checks, and a pause with a reason; the last item is a checkpoint.
- [ ] Dependencies form no cycles and point only to earlier items.
- [ ] On a re-plan, ticked items are unchanged and no id was reused.

## Examples / references

```txt
Horizontal (avoid):     Vertical (use):
T1 all DB tables        T1 user can request a reset link (table + endpoint + email + tests)
T2 all endpoints        T2 user can set a new password from the link
T3 all UI               CP1 reset flow end to end · pause: human (first end-to-end path)
                        T3 expired or reused links are rejected
                        CP2 all criteria · pause: skipped (T3 adds only rejection paths, covered by tests)
```
