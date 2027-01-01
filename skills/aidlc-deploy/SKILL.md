---
name: aidlc-deploy
description: Ships a reviewed work item, either by opening a PR for CI/CD to deploy after a human merges, or by running the user's own deploy method on explicit approval, with a written rollout, rollback and health check. Merges the work item's spec changes into the main specs on the branch before it ships. Optional watch mode handles PR comments and CI results, recording a decision in spec.md for every comment and closing the work item once it's deployed. Use when review is approved, or to check on an open PR.
---

# Deploy

## Purpose

Get a reviewed change to users safely: a written rollout and rollback, then either a PR that CI/CD deploys after a human merges it, or the user's own deploy method run with explicit approval. Watch mode keeps working on the PR until it merges. The work item's spec changes are merged into the main specs (`.aidlc/specs/<domain>/spec.md`) on the branch first, so code and spec ship together.

## When to use

- `review.md` is approved, and `deploy.md` is missing, a draft, or approved but not shipped yet.
- `aidlc-deploy watch`: check an open PR for new comments, CI results and merge state.

**Not for:** merging. No aidlc skill merges a PR; a human does.

## Inputs / prerequisites

- `review.md` `approved`, `spec.md`, `todo.md`, on the work item's branch (`feat/<slug>` or `fix/<slug>`) with a clean code tree (aidlc files may be uncommitted).
- `.aidlc/aidlc-config.json`: `deploy` (`method`, `command`, `healthCheck`), `commandSafety`, `permissions`.
- The project's CI/CD config (`.github/workflows/`, `.gitlab-ci.yml`, etc.) and release conventions (version file, changelog).
- The git host CLI (`gh`, `glab`) if available. Without one, give the human the commands, and ask them to paste PR comments and CI status.
- `references/deploy-checklist.md`.

## Steps

**Context:** runs in the main conversation, because PR comments need the human's decisions. Reading CI logs and diagnosing a failure runs in a fresh subagent where supported; it returns the cause and a proposed fix slice. **Model:** start that subagent on `models.<assistant>.deploy` from `.aidlc/aidlc-config.json` when it's set (`<assistant>` is the one you're running in, e.g. `claude-code`); otherwise keep the session's model. If the assistant can't use that model for a subagent, say so and run on the current one.

### 1. Choose the method

Propose the method from `deploy.method`, or infer it from the repo (a CI/CD workflow that deploys on merge → `pr`), and ask the user to confirm or name their own:

- **pr:** push the branch and open a PR; CI/CD deploys after a human merges.
- **command:** run the user's deploy command, e.g. `fly deploy` or `make deploy-staging`.

**Done when:** the user has confirmed the method, and the command if it's `command`.

### 2. Write `deploy.md`

If `deploy.md` is already `approved` but hasn't shipped (no `pr:` for `pr`, no passing deploy under Result for `command`), go to step 3.

Work through `references/deploy-checklist.md`: version bump and changelog entry if the project uses them, migrations, config and env vars, feature flags. If the version bump or changelog entry is missing, make it, commit it on the user's OK and stop: `aidlc-review` runs again on just that change, then this skill resumes. Then write `deploy.md` (template in Outputs) with concrete Spec changes, Rollout, Rollback and Observe sections. For Spec changes, do the check in step 3 and list each domain with the requirements it adds, modifies or removes. Rollback names the exact steps or command and what triggers it. Present it and end your turn. On an explicit approval, set `deploy.md` `approved` and go to step 3.

**Done when:** `deploy.md` is written and presented, with no unresolved spec conflict.

### 3. Merge the spec changes

Take `## Spec changes` from `spec.md`. If it's `none`, or missing (a work item from an earlier version), and this branch hasn't changed `.aidlc/specs/` since the merge base, say so and skip this step. "Merge base" means `git merge-base origin/<default> HEAD`; without a remote, use the local default branch.

**Branch already merged** (ask if you can't tell; a squash merge doesn't show in the history): skip the check and the merge below. Run `git fetch` and look at the main specs on `origin/<default>`.

- They already hold the delta (every `ADDED` and `MODIFIED` text is there, every `REMOVED` name is gone): nothing to do.
- They don't: once `deploy.md` is approved, create `docs/<slug>` from `origin/<default>`, apply the delta to the files there, commit, and offer to push it and open its own PR.

Either way, switch to the default branch and pull before step 4.

**Check (part of step 2, and before every repeat):** run `git fetch`, then for each domain compare `.aidlc/specs/<domain>/spec.md` at the merge base and at `origin/<default>`.

- **The file changed on the default branch:** another work item got there first. If it changed a requirement in this delta, show both versions and ask which behaviour is right; record the answer in `## Decisions` and update `## Spec changes` to match. Then, on the user's OK, bring the default branch in (see below).
- **Name not found:** a `MODIFIED` or `REMOVED` requirement isn't in the main spec at the merge base, or an `ADDED` one already is. Ask; don't guess. (This branch's own copy doesn't count: an earlier merge may have changed it.)
- **Ignored by git** (`git check-ignore .aidlc/specs/<domain>/spec.md`): ask the user to un-ignore `.aidlc/specs/`, or to skip the merge.

**Bring the default branch in:** `git merge origin/<default>`, never a rebase. Where `.aidlc/specs/` conflicts, take the default branch's version; the merge below adds this work item's changes again. Show any other conflict to the user and ask. The code changed, so stop here: `aidlc-review` runs again, then this skill resumes.

**Merge (only once `deploy.md` is approved):**

1. For each domain in the delta, and any other this branch already changed, start from the file at the merge base, or from the template in Outputs for a new domain. Never start from a copy this branch already changed, so repeating the merge gives the same result.
2. `ADDED`: append the requirement. `MODIFIED`: replace its text and scenarios, leaving out the `(was: …)` note. `REMOVED`: delete it. Leave every other requirement as it is, word for word. If a domain has no requirements left, delete its file.
3. Stage only the `.aidlc/specs/` files by path and commit `docs(spec): update <domains> for <slug>` on this branch. If nothing changed, there's nothing to commit.

**Done when:** the main specs hold the delta and are committed, or the step was skipped with a reason.

### 4. Ship

If the branch isn't merged yet, ask once whether to commit the work folder: **yes**, one commit `docs(aidlc): <slug> spec, plan and review` on this branch, so it ships in the PR; or **no**, keep it local. Do what the user picks, then:

- **pr:** `git push -u origin <branch>` (never force). Open the PR with `gh pr create` (or give the human the command). The body holds the spec objective, the slice list, Decisions, Spec changes, and the Rollout and Rollback sections. Record the URL in `deploy.md` (`pr:`); if the human opened the PR, ask for it.
- **command:** if the branch isn't merged yet, tell the user it's ready to merge, and stop; `aidlc next` resumes here once they say it is. Run the command only after the branch is merged, from the up-to-date default branch, or when the user explicitly says "deploy from branch"; in that case log the reason in `deploy.md`. Show the exact command and wait for an explicit "run it", even if `permissions.allow` covers it. Run it, then run `deploy.healthCheck` (or the Observe checks). Record the output (redacted) in `deploy.md`. If the health check fails, show the Rollback steps and run them only on the user's OK.

After opening a PR, say that `aidlc-deploy watch` picks up the merge and closes the work item. After a deploy command with a passing health check, go to step 6.

**Done when:** a PR is open and recorded, or the command ran and its health check result is recorded.

### 5. Watch (optional, on demand)

Each `aidlc-deploy watch` run checks once; while the session stays open it may re-check every few minutes if the user asks. For `command` with no PR, ask whether the branch is merged and go to step 4 or 6. Otherwise read the PR's state, CI checks, and review comments newer than the last one recorded in the Watch log.

- **CI failing:** read the failing job's log and diagnose. The fix becomes a fix slice.
- **Each new comment:** propose a decision with a recommendation (accept, decline with reason, or answer a question) and a draft reply. The user picks. Record every comment's outcome in `spec.md` `## Decisions` as `D<n> (PR #<n> comment by <author>): <decision> · <how resolved> · <date>`.
- **Accepted changes:** append fix slices plus a checkpoint to `todo.md` in the existing format, set `todo.md` to `draft`, and hand back: the human approves the slices, `aidlc-build` builds them, `aidlc-review` re-reviews. If the accepted change alters behaviour, update `## Spec changes` in `spec.md` too, and show the user the new text with the decision.
- **The PR conflicts with the default branch:** on the user's OK, bring the default branch in as in step 3.
- **The branch is ahead of the PR and the review is approved again:** repeat step 3, then `git push` to update the PR.
- **Replies:** post a reply only after the user approves its text.
- Append a line to the Watch log (date · PR state · CI · comments handled → D/T ids). Updates to aidlc files stay uncommitted unless the user asks.

**Done when:** every new comment has a recorded decision, every CI failure has a fix slice or an explanation, and the Watch log is updated.

### 6. After deploy, close the work item

When watch sees the PR merged, or the deploy command ran and its health check passed (if it hasn't run, do step 4 first):

1. If CI/CD deploys on merge, watch that run and the health check, and record the result in `deploy.md`. If either fails, show the Rollback steps and stop here. A rollback that reverts the merge also reverts the main specs.
2. If the branch isn't merged yet (a "deploy from branch"), say so, leave `deploy.md` `approved`, and stop; run this step again once the user says it's merged.
3. Get onto the default branch with `git switch <default>`, and `git pull` if there's a remote. If another worktree has the default branch checked out, pull there instead and copy the work folder over.
4. Set `deploy.md` `status: done` there. If the work folder is tracked in git, ask whether to commit that (directly or via a PR, whichever the repo requires), so other clones see it's finished. The folder stays where it is; other skills ignore it from now on.
5. Offer to delete the merged branch and the worktree.

A PR closed without merging: report it and ask what to do (reopen, or `aidlc drop`). The main specs on the default branch were never touched.

**Done when:** `deploy.md` is `done` on the default branch, or the reason it isn't is stated.

## Outputs

`deploy.md`:

```markdown
---
work: 2026-12-07-password-reset
artifact: deploy
status: draft
method: pr
pr: https://github.com/acme/app/pull/42
updated: 2026-12-07
---
# Deploy: <title>

## Method          (pr → CI/CD after merge | command: `<cmd>`)
## Spec changes    (per domain: + added, ~ modified, - removed; or none)
## Pre-deploy      (version, changelog, migrations, config/env, flags: done or n/a)
## Rollout         (flag, staged or full; preconditions)
## Rollback        (exact steps or command; what triggers it)
## Observe         (health check, metrics, logs; for how long; what healthy looks like)
## Result          (command output or CI/CD deploy run, health check)
## Watch log       (date · PR state · CI · comments handled → D/T ids)
```

`.aidlc/specs/<domain>/spec.md`, the main spec:

```markdown
# Spec: auth

## Purpose
How people prove who they are and recover access.

## Requirements

### Reset link expiry
Reset links expire after 1 hour.
- Given a link older than 1 hour, when it's opened, then it's rejected
```

Plus: a pushed branch and open PR (`pr`); decisions in `spec.md`; fix slices in `todo.md`; updated main specs.

## Constraints / guardrails

- Never merge a PR, force-push, or skip CI.
- Before switching to a branch that already has this work merged, check `git status --porcelain --untracked-files=no -- <work folder>`. If it prints anything, `git stash push -- <work folder>` first and `git stash pop` after switching and pulling. If it prints nothing, don't stash or pop: another stash could be on top.
- Main specs change only here, only from an approved `## Spec changes`.
- Every deploy command needs an explicit approval in this conversation; `permissions.deny` commands never run.
- Every PR comment gets a recorded decision, including declined ones.
- Behaviour changes from comments or CI go through fix slices, build and review.

## Quality checks / definition of done

- [ ] `deploy.md` has concrete Rollout, Rollback and Observe sections and was approved before shipping.
- [ ] PR recorded in `deploy.md`, or command result and health check recorded.
- [ ] Every handled PR comment has a Decision in `spec.md`; replies were posted only after approval.
- [ ] The main specs were merged and committed before the PR opened or the command ran, or the skip has a reason.
- [ ] After a merged deploy, `deploy.md` is `done`.

## Examples / references

```txt
Watch 2026-12-09 · PR #42 open · CI ✓ · 2 new comments
- maria: "unknown emails should also return 202" → accepted → D4, fix slice T9 + CP3
- li: "why not JWT for tokens?" → answered (opaque tokens can be revoked; see D2) → D5, reply approved and posted
```

- `references/deploy-checklist.md`: pre-deploy checks, rollout options, rollback, observe, versioning.
