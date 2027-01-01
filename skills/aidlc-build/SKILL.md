---
name: aidlc-build
description: Builds the next todo.md item, or with `auto` every ready item, then review, fix and re-review in a loop that stops only at necessary gates. A slice is built test-first (red, green, refactor), proved with runtime evidence, ticked and committed; a checkpoint validates everything built so far and pauses for the human if marked. Use for every build-phase item, for any bug fix (failing test first), or whenever behaviour changes, even when the fix looks obvious.
---

# Build

## Purpose

Build one item from `todo.md` so that it's proven, not assumed. For a slice: a failing test, the minimum code to pass, a clean-up, the runtime check, one commit. For a checkpoint: validate the whole build so far against the spec, then pause for the human only when the plan says so.

## When to use

- `aidlc-build`: build the next ready item, then stop.
- `aidlc-build auto` (or `aidlc loop`): build every ready item in order, review, fix the blocking findings and re-review until the verdict is `approve`, stopping only at the gates in step 10.
- Fixing a bug: reproduce it with a failing test before touching code.
- A behaviour change with no slice: ask the human to add it to a work item (`aidlc new`, then `aidlc-spec`).

**Not for:** planning (use `aidlc-plan`), experiments (use `aidlc-spike`), or review (use `aidlc-review`).

## Inputs / prerequisites

- The work folder and item id. `todo.md` is `approved`; the item is unticked and not blocked, and everything in its `depends` or `after` is ticked.
- `spec.md` (Testing decisions, Success criteria), `.aidlc/aidlc-config.json` (`commands`, `loop.maxAttempts`), `.aidlc/context.md` (baseline).
- `references/testing-patterns.md`.

## Steps

**Context:** each item runs in a fresh subagent where the assistant supports subagents. It gets only the work folder path and the item id, reads the slice's `What:`, `Files likely touched:`, acceptance criteria and the spec's seams, and returns a few lines: done with the commit SHA, awaiting the human, or blocked with the reason. The main conversation keeps only `todo.md` state, never diffs or test logs. Without subagents, items run inline. **Model:** start each item's subagent, fix slices included, on `models.<assistant>.build` from `.aidlc/aidlc-config.json` when it's set (`<assistant>` is the one you're running in, e.g. `claude-code`); otherwise keep the session's model. If the assistant can't use that model for a subagent, say so and run on the current one, or offer a fresh session on that model running `aidlc next`; the summary names the model used instead.

### 0. Check the starting point

You're on the work item's branch, `feat/<slug>` or `fix/<slug>`, and the code tree is clean: `git status --short -- . ':(exclude).aidlc/work'` is empty (aidlc files may be uncommitted). If `testFocused` is empty, use `test`. If `test` is empty too, stop and ask for a test-setup slice (one trivial passing test, and `commands.test`/`testFocused` filled in, in the same commit).

**Done when:** the branch is right, the tree is clean, and a test command exists. A checkpoint (`CP<n>`) goes to step 8.

### 1. Load the slice

Read its `What:`, acceptance criteria and `Done when`, the spec's seams, and start from its `Files likely touched:` (widen only if needed). Pick the highest agreed seam that observes each criterion. If none does, mark the slice blocked (step 9).

**Done when:** each criterion has a seam and a test you're about to write.

### 2. Red

Write one test for one criterion, at its seam, through the public interface. Run it with `commands.testFocused` and watch it fail on the assertion. If it won't compile, add a stub with the right signature. For a bug, the test reproduces the reported symptom. If it passes first time, the behaviour exists or the test is wrong: tighten it, or note that the behaviour already exists. **Refactor slices:** skip red; run the named tests and confirm they pass.

**Done when:** the test ran and failed on its assertion. Tick `red` after the first criterion.

### 3. Green

Write only enough code to pass that test, and rerun it. Repeat steps 2–3 for each criterion.

**Done when:** every criterion's test went red then green, and each criterion is ticked.

### 4. Refactor

Remove duplication, improve names, simplify, with no behaviour change. Rerun the focused tests after each change.

**Done when:** tests still pass and the code follows the patterns around it.

### 5. Full checks

Run `commands.build`, `test`, `lint`, `typecheck` (skip empty ones and say so). Only new failures against the baseline count.

**Done when:** no new failures. Tick `green`.

### 6. Runtime proof (slices with `runtime:`)

If the port is taken, stop and ask; never kill a process you didn't start. Start `commands.run` in the background (the assistant's background tool, or `<run> > "$TMPDIR/aidlc-run.log" 2>&1 &` with its PID), poll for readiness up to 60 seconds, run the exact check, compare with the expected result, then always stop the app and confirm the port is free. For `runtime: manual:`, ask the human; in auto mode, mark the slice blocked with `needs manual check`.

**Done when:** the result matches and the app is stopped. Tick `runtime`.

### 7. Tick and commit the slice

Tick the slice and bump `updated` in `todo.md`. Stage only the slice's code and test files by path (never `.aidlc/work/`), and commit with the slice's `commit:` line verbatim as the subject, runtime evidence (redacted) in the body. A failing commit hook is a failed check.

**Done when:** one commit holds the slice's code and tests, and `todo.md` shows it ticked.

### 8. Checkpoint

1. Run the full checks from step 5.
2. Run each `Validate` item: start the app as in step 6 where needed, perform the steps, compare with the expected result, and stop the app.
3. Write a short evidence block under the checkpoint: each check, its result, and the commands run.
4. **`pause: skipped`:** if everything passed, tick the checkpoint.
5. **`pause: human`:** show the evidence to the human with what to look at, and end your turn. From a subagent, return the evidence summary instead; the main conversation shows it. Tick only on their explicit OK. If they raise a problem, add a fix slice before the checkpoint, add its id to the checkpoint's `after`, remove the evidence block, set `todo.md` to `draft`, and stop.
6. If this was the last item, set `todo.md` `status: done`.

A failed validation marks the checkpoint blocked, naming the criterion and the slices most likely responsible.

**Done when:** the checkpoint is ticked, or waiting on the human with evidence written, or blocked with a reason.

### 9. On failure

An attempt fails when a check still fails after 3 fix-and-rerun cycles, or meeting it needs a change outside the slice.

1. Stop the app if running.
2. Save the attempt: `git stash push --include-untracked -m "aidlc <slug> T<n> attempt <k>: <reason>" -- . ':(exclude).aidlc/work'`.
3. In `todo.md`, untick this attempt's boxes, set `attempts: <k>`, add `- attempt <k>: <reason>`; at `loop.maxAttempts`, append `· blocked: <reason>`.
4. Return the reason.

Block immediately, without counting an attempt, when the item can't be built as written (spec or plan wrong, no seam, decision outside the slice). Say what needs to change.

**Done when:** the code tree matches HEAD and `todo.md` records the attempt or the block.

### 10. Auto mode (`aidlc-build auto`)

Before starting: `todo.md` is `approved` (or `done`, with review still to pass), the code tree is clean, and you're on the work item's branch. If a model set for `build` or `review` can't be used for subagents, say so once now; during the loop, run on the current model rather than stop. Then loop, without stopping between items or rounds to ask:

1. **Build:** take the next ready item, run steps 0–9 for it (in a fresh subagent where supported), record the one-line result, and continue until every item is ticked.
2. **Review:** check that every item is ticked with no new failures against the baseline, then invoke `aidlc-review` in auto mode. Its steps 1–6 run in a new subagent each round, never the one that built the code, on the `review` model rather than the `build` one.
3. **`changes-requested`:** the reviewer has added fix slices and left `todo.md` `approved`. Go back to 1 and build them, then review again.
4. **`approve`:** stop at the review gate. The human approves the review; auto mode never does.

Starting auto mode is the human's approval of fix slices for Critical and Required findings, and of nothing else. Optional and Nit findings are reported, not built.

Stop only at a necessary gate:

- a `pause: human` checkpoint with its evidence written;
- an item blocked: attempts at `loop.maxAttempts`, can't be built as written, or a `runtime: manual:` check;
- a command that needs approval: anything in `commandSafety.requireApproval`, or anything `git revert` can't undo (a migration on real data, deleting data, touching secrets, a deploy);
- the review verdict is `approve`, waiting for the human;
- a blocking finding marked `needs: spec change` or `needs: plan change` and not `(handed over)`: build the other fix slices first, then stop before the next review and name the skill it needs (`aidlc-review` step 7 hands it over);
- a review just finished at round `loop.maxAttempts`, still `changes-requested`;
- `todo.md` back in `draft` (slices waiting for the human);
- no subagents, and this session built any of the code: stop before the review and ask for a fresh session running `aidlc loop`. A session that has built nothing runs the review itself.

Re-running `aidlc-build auto` after a stop resumes from disk: the next ready item, or review when every item is ticked.

End with a short summary: items done (with commit SHAs), checkpoints validated, review rounds with their verdicts, open Optional and Nit findings, any configured model that wasn't used, and why it stopped.

**Done when:** the verdict is `approve` and waiting for the human, or the run stopped at another named gate.

## Outputs

- A slice: tests and code in one commit, with runtime evidence in the body.
- A checkpoint: an evidence block in `todo.md`, ticked or awaiting the human.
- Auto mode: one commit per slice, a `review.md` round per review, a run summary, and the gate it stopped at.
- On failure: `todo.md` with the attempt or block recorded, and the attempt in a stash.

## Constraints / guardrails

- Test behaviour through public interfaces; a test that breaks on a pure refactor is coupled to the implementation.
- Expected values come from an independent source (a literal, a worked example, the spec), never recomputed the way the code does.
- One test, then one implementation, in turn. Stay inside the slice's acceptance criteria.
- Failing tests stay as they are unless the human approves changing them.
- Mock only at system boundaries (network, clock, third-party APIs).

## Quality checks / definition of done

- [ ] Every acceptance criterion has a test seen failing before the code existed (refactor slices: named tests passed before and after).
- [ ] No new failures against the baseline.
- [ ] Runtime checks ran, matched, and the app was stopped.
- [ ] One commit per slice, subject verbatim from its `commit:` line.
- [ ] Checkpoints have written evidence; `pause: human` ones were ticked only on the human's OK.
- [ ] Auto mode stopped only at a necessary gate, and said which; every review round ran in a fresh context.

## Examples / references

```txt
T2 red:   pnpm vitest run src/auth/reset.test.ts → FAIL "expected 200, received 404"
T2 green: pnpm vitest run src/auth/reset.test.ts → PASS
checks:   build ✓ · test ✓ (3 baseline failures, 0 new) · lint ✓ · typecheck ✓
runtime:  curl … localhost:3000/reset/abc123 → 200 ✓ · app stopped
commit:   feat(T2): user can set a new password from the link

CP1 evidence: full checks ✓ · criteria 1–2: link requested, password set, login ✓ → paused for human (first end-to-end path)

auto:     T1–T3, CP1–CP2 ✓ → review round 1: changes-requested (1 Critical, 1 Required) → T4, T5, CP3 ✓
          → review round 2: approve → stopped at the review gate
```

- `references/testing-patterns.md`: test structure, naming, mocking, test sizes.
