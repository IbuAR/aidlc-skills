---
name: aidlc-review
description: Reviews a branch before merge for code quality, performance and security (each with its own checklist), whether it does what spec.md asked, and breaking changes to public contracts. Writes review.md with severity-labelled findings and a verdict, and turns blocking findings into fix slices. Use when all todo items are built, before merging any branch, or when asked to review a diff or PR.
---

# Review

## Purpose

Gate the merge on quality, performance and security, and on whether the code does what the spec asked. Findings carry a severity so it's clear what blocks the merge; fixes go back to `aidlc-build` as fix slices.

## When to use

- Every `todo.md` item is ticked, and `review.md` is missing, `changes-requested`, or stale (its head SHA is behind the branch).
- Any diff, branch or PR. Without a work folder: skip the Spec check, give findings in the conversation, add no slices.

**Not for:** writing fixes. That's `aidlc-build`.

## Inputs / prerequisites

- The work item's branch and its base: `origin/<default>` after `git fetch`, or the local default branch when there's no remote. A local default branch can be behind, and the diff would then include other people's merged work.
- `spec.md`, `todo.md`, and the previous `review.md` if any.
- `.aidlc/aidlc-config.json` (`commands`, `contracts`, `risk.high`, `loop.maxAttempts`) and `.aidlc/context.md` (baseline).
- The repo's own standards (CONTRIBUTING, coding standards, ADRs, lint config). They override the generic checklists.
- `references/quality.md`, `references/performance.md`, `references/security.md`.

## Steps

**Context:** steps 1–6 run in a fresh subagent: the `aidlc-reviewer` agent where the plugin or project provides it, any other fresh subagent where not, or a fresh session (`aidlc next`) where there are no subagents. It gets only the work folder path, the base branch, and `auto` when `aidlc-build auto` started it, never the build conversation, so it reviews code it didn't write. It may split the Spec check and the three standards areas into separate subagents. It returns the verdict, counts per severity per area, and the worst finding in each; step 7 runs in the main conversation. **Model:** start the subagent, and any it splits into, on `models.<assistant>.review` from `.aidlc/aidlc-config.json` when it's set (`<assistant>` is the one you're running in, e.g. `claude-code`); otherwise keep the session's model. If the assistant can't use that model for a subagent, say so and run on the current one, or, outside auto mode, offer a fresh session on that model running `aidlc next`; the summary names the model used instead. The context is fresh whatever the model.

### 1. Pin the diff and run the checks

The code tree must be clean (`git status --short -- . ':(exclude).aidlc/work'` empty); if not, stop and ask. Record base and head SHAs; capture `git diff <base>...HEAD -- . ':(exclude).aidlc'` and the commit list. Over ~400 changed lines, say so and review in commit order. Run `commands.build`, `test`, `lint`, `typecheck` yourself (skip empty ones); only new failures against the baseline count.

**Done when:** SHAs, diff size and each check's result are recorded.

### 2. Carry the previous round

If `review.md` exists, list its Critical and Required findings under `## Prior round` as `resolved` or `open`. This round's number is the previous `round` + 1, or 1 if the previous review was `approved`. With a previous review, steps 3–5 cover only the code changed since the previous `head:` and what it affects, plus any criterion not yet `met`; carry the other marks forward. New Required findings are raised only on that code; a Critical one is raised wherever you see it. If this round reaches `loop.maxAttempts` still `changes-requested`, write `review.md` and the fix slices as usual, set `todo.md` to `draft` even in auto mode if any were added, and hand to the human.

**Done when:** every prior blocking finding is marked, or this is round 1.

### 3. Spec check

Mark each numbered success criterion in `spec.md` `met`, `partial` or `missing` (partial or missing is Required). Check every entry in `## Decisions` is reflected in the code. Check the code against `## Spec changes` (if the section is missing, the work item is from an earlier version: say so and skip this check): each `ADDED` and `MODIFIED` requirement and its scenarios hold, each `REMOVED` one is gone, and no observable behaviour changed that the section leaves out. A mismatch is Required: a fix slice if the code is wrong, `needs: spec change` if the section is. Flag behaviour nobody asked for, and slices whose tests don't exercise their acceptance criteria.

**Done when:** every criterion, decision and spec change has a mark.

### 4. Quality, performance, security

Read the tests first, then the code. For each changed file, apply the sections of each checklist that fit the change:

- **Quality** (`references/quality.md`): correctness, error handling, readability, structure, tests, dependencies.
- **Performance** (`references/performance.md`): data access, algorithms, resources, concurrency, payloads.
- **Security** (`references/security.md`): input, auth, secrets, injection, data exposure, dependencies. Apply all of it on `risk.high` paths.

Skip what the linter already enforces. Before keeping a finding, check the callers, guards and tests around it; drop what they rule out.

**Done when:** every changed file has been checked on all three, and the checklist sections applied are recorded.

### 5. Contracts

A contract is touched when its schema `path` changed or the code serving it changed. With a path, compare `git show <base>:<path>` with HEAD (use `oasdiff`, `buf breaking` or `graphql-inspector` only if already installed). Without one (webhook, package, CLI), compare the code that builds it. Breaking means: removed or renamed operation, field, enum value or export; new required input; narrowed input type; changed default, status code, error shape, auth or meaning. Unplanned breaking changes are Critical; a change `spec.md` doesn't list is a Spec finding.

**Done when:** each touched contract is `no change`, `compatible` or `breaking`.

### 6. Verdict, fix slices, `review.md`

Severity: **Critical** (security hole, data loss, broken behaviour, unplanned breaking change) · **Required** (must fix before merge) · **Optional** · **Nit**. Pre-existing issues go in their own section, don't count, and get no slice.

Verdict: `changes-requested` if any Critical or Required finding is open, else `approve`. For `changes-requested`, append fix slices to `todo.md` in the existing format (ids continue, `fix(T<n>)` commits, refactor-style red for no-behaviour fixes), followed by a checkpoint, and set `todo.md` to `draft`. **In auto mode**, below `loop.maxAttempts`, set it to `approved` instead: starting auto mode approved these fixes. If no slice was added, leave its status alone. Write `→ T<n>` on each finding. A fix that needs a spec or plan change gets no slice; mark it `needs: spec change` or `needs: plan change`.

Write `review.md` (`status: draft`, `round: <n>`, `head: <sha>`). Don't commit it; that's up to the user.

**Done when:** `review.md` is written and every open blocking finding has a fix slice or a `needs:` mark.

### 7. Present, then apply the reply (main conversation)

**In auto mode**, a `changes-requested` verdict with fix slices, below `loop.maxAttempts`, isn't presented: return to `aidlc-build auto`, which builds them and asks for the next round. Every other result is presented as below.

Show the verdict, counts per severity per area, and the worst finding in each. End your turn. Then:

- Approval of an `approve` verdict: set `review.md` `approved`.
- Confirmation of fix slices: set `todo.md` `approved` and `round: 0` in `review.md`, so the round limit counts from the human's last decision.
- A `needs: spec change` or `needs: plan change` finding: on the user's OK, append `(handed over)` to it, set `round: 0`, and invoke `aidlc-spec` or `aidlc-plan` with the finding. Build any open fix slices first.
- A disputed finding: revise, re-check the verdict, present again.

**Done when:** the reply is applied, or auto mode has gone back to building.

## Outputs

`review.md`:

```markdown
---
work: 2026-12-07-password-reset
artifact: review
status: draft
verdict: changes-requested
round: 1
head: 9f8e7d6
updated: 2026-12-07
---
# Review: <title>

Base `main` @ 1a2b3c4 · Head `feat/password-reset` @ 9f8e7d6 · 312 lines changed
Checks: build ✓ · test ✓ (0 new failures) · lint ✓ · typecheck ✓
Spec: criteria 1 met · 2 met · 3 partial · decisions D1–D3 reflected · spec changes: auth 2 of 2 match
Checklists applied: quality (errors, tests), performance (data access), security (input, auth, secrets)

## Spec
- **Required:** criterion 3 ("expired links are rejected") has no test. → T6
## Quality
- **Nit:** `tkn` → `resetToken`. `src/auth/reset.ts:12`
## Performance
## Security
- **Critical:** reset token compared with `==` (timing leak); use a constant-time compare. `src/auth/reset.ts:41` → T7
## Contracts
- openapi `api/openapi.yaml`: compatible (adds `POST /password-reset`)
## Prior round
## Pre-existing (not introduced here)
```

## Constraints / guardrails

- Keep the Spec check separate from the three standards areas; one can fail while the others pass.
- The reviewer never runs in the context that built the code.
- Lead with what matters: one structural problem outranks ten nits.
- Every finding names file and line and says what to change. Code changes go through `aidlc-build`.

## Quality checks / definition of done

- [ ] The reviewer ran the checks.
- [ ] Every success criterion, decision and spec change is marked.
- [ ] Quality, performance and security checklists applied and recorded; security in full on `risk.high` paths.
- [ ] Every touched contract has a verdict.
- [ ] Every finding has severity, location and fix; every open blocking finding has a fix slice or `needs:` mark.
- [ ] `review.md` records `head:`; statuses changed only on the human's reply, except `todo.md` in auto mode.

## Examples / references

- `references/quality.md`, `references/performance.md`, `references/security.md`: checklists with bad/good examples.
