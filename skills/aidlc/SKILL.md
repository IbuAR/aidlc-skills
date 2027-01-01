---
name: aidlc
description: Router for the aidlc workflow. Shows where a work item is, what comes next, records approvals, and runs the next step (spec → plan → build → review → deploy).
disable-model-invocation: true
---

# aidlc

## Purpose

Answer three questions for the current work item: where am I, what's next, which skill does it. Then run that skill, stopping wherever a human has to approve.

## When to use

- `aidlc new <slug>`: start a work item.
- `aidlc` or `aidlc status`: where am I and what's next (read-only).
- `aidlc next`: run the next step.
- `aidlc loop`: same as `aidlc-build auto`.
- `aidlc drop`: close a work item you won't ship (e.g. a spike that led nowhere).

**Not for:** setting up a repo (`aidlc-onboard`), explaining code (`aidlc-explain`), docs (`aidlc-docs`), or questions about aidlc itself (`aidlc-help`).

## Inputs / prerequisites

- `.aidlc/aidlc-config.json`. If it's missing, suggest `aidlc-onboard`, and stop.
- Its `version`, the setup version. The current setup version is 2; a missing or invalid value counts as 1. Say one line, once per conversation, and carry on without waiting. Lower: `setup is behind (1 → 2): run aidlc-onboard update to add what's new`. Higher: `this repo's setup is newer than your aidlc: update aidlc`. Equal: say nothing.
- The unfinished work folders in `.aidlc/work/` and their artifacts' frontmatter. A folder is finished when `deploy.md` is `done`, or `spec.md` or `findings.md` is `dropped`. Ignore finished ones, and any `archive/` folder left by an earlier version.

## Steps

**Context:** the router runs in the main conversation and stays thin: it reads frontmatter and checkboxes, never code, diffs or logs. Heavy phases run in their own subagents (plan drafting, each build item, review, spike experiments) and return a few lines.

### 1. Resolve the work item

- `new <slug>`: ask for the ask in one line, and ask "feat or fix?" with your guess from the ask. Create branch `feat/<slug>` or `fix/<slug>` (offer a git worktree if this checkout has an active item) and folder `.aidlc/work/<today>-<slug>/`.
- On a `feat/<slug>` or `fix/<slug>` branch: use the unfinished folder `.aidlc/work/<YYYY-MM-DD>-<slug>/`. If only finished ones match, use the newest.
- Otherwise list the unfinished folders, mark spikes (only `findings.md`), and use the only one or ask. With none, suggest `aidlc new <slug>` or `aidlc-spike`.

**Done when:** one work folder is selected and its branch is checked out (a spike folder can stay on its current branch).

### 2. Derive the next step

Take the first matching row. "Ready item" = first unticked `todo.md` item whose `depends`/`after` are ticked and that isn't blocked.

| # | State | Next |
| --- | --- | --- |
| 1 | finished (`deploy.md` `done`, or `dropped`) | nothing left: say so, and suggest `aidlc new <slug>` |
| 2 | `findings.md`, no `spec.md` | offer `aidlc-spec` on this folder, or `aidlc drop` |
| 3 | no `spec.md` | intent unclear → `aidlc-interview`, then `aidlc-spec`; else `aidlc-spec` |
| 4 | `spec.md` draft | spec gate: resolve open questions, approve or revise |
| 5 | spec approved, no `todo.md` | `aidlc-plan` |
| 6 | `plan.md` draft | `plan.md` has `replan:` → `aidlc-plan` (re-plan); else plan gate |
| 7 | `todo.md` draft, `plan.md` approved | confirm the fix slices (from review or PR comments) |
| 8 | a `pause: human` checkpoint has its evidence written, is unticked, and all its `after` items are ticked | checkpoint gate: OK or raise a problem |
| 9 | ready item exists | `aidlc-build` on it |
| 10 | unticked items, none ready | blocked: list each with its reason |
| 11 | all ticked; `review.md` has a `needs:` finding not marked `(handed over)` | `aidlc-review` step 7: on the human's OK, on to `aidlc-spec` or `aidlc-plan` |
| 12 | all ticked; `review.md` missing, `changes-requested`, or stale (code changed since its `head:`: `git diff --quiet <head> HEAD -- . ':(exclude).aidlc'` fails) | `aidlc-review` |
| 13 | `review.md` draft with verdict `approve` | review gate |
| 14 | review approved; `deploy.md` missing, draft, or approved but not shipped (no `pr:` for method `pr`; no passing deploy under Result for `command`) | `aidlc-deploy` (draft → deploy gate) |
| 15 | `deploy.md` approved and shipped, not done | waiting for merge: suggest `aidlc-deploy watch` |
| 16 | anything else | report what doesn't fit, and ask |

For `aidlc` and `aidlc status`, report and stop here.

**Done when:** you can state it in one line, e.g. `2026-12-07-password-reset · build · next: T3 (T1–T2 done, CP1 ✓, 0 blocked)`.

### 3. Gates

At a gate (rows 4, 6, 7, 8, 11, 13, 14), present what needs deciding and wait. Hand the reply to the skill that owns the artifact; it records the approval on disk. Before moving past a gate:

- **spec → plan:** spec approved, Open questions empty.
- **plan → build:** every slice has acceptance criteria and `Done when`; the last item is a checkpoint.
- **build → review:** every item ticked, no new failures against the baseline.
- **review → deploy:** verdict `approve`, approved, no open Critical or Required finding.

**Done when:** the approval is recorded, or the failing check is reported.

### 4. Hand off

Invoke the skill and pass the work folder path. If the assistant can't invoke skills, read `<name>/SKILL.md` from the installed skills folder and follow it. User-invoked skills (`aidlc-spike`, `aidlc-onboard`, `aidlc-explain`, `aidlc-docs`) are named for the human to run.

**Models:** `models.<assistant>.<step>` in the config names the model for a step (`<assistant>` is the one you're running in, e.g. `claude-code`). `aidlc-plan`, `aidlc-build` and `aidlc-review` start their subagents on it themselves. `aidlc-interview`, `aidlc-spec` and `aidlc-deploy` run in this conversation, and a skill can't switch its model: if one is set, say so in one line before invoking the skill, e.g. `spec is set to <model>; switch now if you aren't on it`, once per step per conversation, and carry on without waiting.

**`aidlc loop`:** invoke `aidlc-build auto`; it builds the ready items, reviews in a fresh subagent, builds the fix slices and reviews again, and stops only at necessary gates.

**Done when:** the skill returned, with its summary or the gate it stopped at.

### 5. Drop a work item

`aidlc drop`: confirm which work item and ask for the reason in one line. Set `status: dropped` in `spec.md` (or `findings.md` when there's no spec), bump `updated`, and add `Dropped: <reason>` under the title. With neither file, offer to delete the empty folder, or write a `spec.md` with only the frontmatter and the reason. The folder stays where it is. If a PR is open, say so: closing it is up to the human, and merging it would still ship the code and its spec changes.

**Done when:** the status and reason are on disk, or the empty folder is gone.

## Outputs

A one-line status; new work folders and branches; `dropped` statuses. Every artifact is written by its own skill.

## Constraints / guardrails

- An approval covers one gate only.
- Read commands from `aidlc-config.json`; if one is empty, say so.
- Follow `commandSafety` and `permissions` even when no hook enforces them.

## Quality checks / definition of done

- [ ] The step reported is the first matching row.
- [ ] Every approval came from the human in this conversation.
- [ ] Gate checks ran before each phase change.
- [ ] Loops end with a stated reason.
- [ ] A setup version that differs was mentioned once, and didn't stop the work.

## Examples / references

```txt
> aidlc
2026-12-07-password-reset · build · next: CP1 "Reset flow works end to end" (pause: human)
T1–T2 done · 0 blocked. Run `aidlc next` to validate CP1.
```
