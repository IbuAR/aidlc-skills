---
name: aidlc-docs
description: Write missing docs or improve existing ones, with every claim, command and example checked against the code.
disable-model-invocation: true
---

# Docs

## Purpose

Make the repo's documentation true and useful: fill gaps, fix drift, and record decisions, with every statement checked against the current code.

## When to use

- A module, API or setup step has no docs.
- Docs look stale: commands fail, examples don't match the code, behaviour changed.
- A decision worth keeping was made and needs an ADR.
- A deployed work item changed public behaviour and the docs need to catch up.

**Not for:** a one-off explanation in the conversation (use `aidlc-explain`).

## Inputs / prerequisites

- The target: a file, module, API, "the README", or a work item.
- Existing docs and their conventions: `docs/`, README, ADR folder, doc comments, changelog format.
- `.aidlc/context.md` and `.aidlc/aidlc-config.json`, if present.
- The main specs, `.aidlc/specs/<domain>/spec.md`, if present: intended behaviour, to check against the code like any other claim. Report a mismatch, don't edit them; `aidlc-spec` corrects them through a work item.
- For a work item, finished or not: `spec.md` (objective, spec changes, contracts affected), `plan.md` Decisions (ADR candidates are flagged there), and the item's commits. The spec is intent and the code is truth: where they disagree, document the code and report the gap.

## Steps

### 1. Inventory and pick the doc type

List the existing docs that cover the target and note their conventions (location, headings, tone, ADR numbering). Pick the type:

| Need | Doc type |
| --- | --- |
| How to install, run, test | README |
| How a module works and how to use it | module doc or doc comments |
| Why we chose X over Y | ADR |
| Endpoint or interface contract | API doc, generated from the schema where one exists |
| What changed in a release | changelog: check the entry `aidlc-deploy` wrote; add one only if it's missing |

Write an ADR only for a decision that is hard to reverse, surprising without its context, and a real trade-off. Number it by the existing scheme, or highest `NNNN` + 1.

**Done when:** the doc type and target path are chosen, matching existing conventions.

### 2. Check for drift

- **For a work item:** list the names, endpoints, flags, config keys and env vars its commits changed, and search all docs for each.
- **For a target doc:** take each statement about behaviour, names, parameters, defaults or commands.

Mark each as `accurate`, `stale` (with what changed) or `unverified: <reason>`, and cite the evidence: `file:line`, or the command and its exit code. Compare documented commands against `commands` in the config and the project's script manifest. Check env vars against `.env.example` or the code, never `.env`.

Before running any documented command, classify it. Run it only if it's read-only or stays inside the repo: build, test, lint, `--help`, a dry-run flag. Ask before anything that matches `commandSafety.requireApproval`, deletes data, installs outside the repo, needs credentials, or touches a network service, database or deploy target. Never run anything in `permissions.deny`. Without a config, ask before every command that isn't read-only. A command you didn't run is `unverified: not run (<reason>)`.

If `.aidlc/context.md` has drifted, report it and suggest re-running `aidlc-onboard`; onboard owns that file.

**Done when:** every statement in scope is marked, with its evidence.

### 3. Write or update

- Describe the current state in timeless language ("Uploads use signed URLs"), except in changelog entries and ADRs, which record history.
- Keep every qualifier, number and caveat that still holds.
- Lead with what the reader needs to do, then why.
- Use examples copied from working code or tests.
- Link to the code rather than restating what it makes obvious.
- **ADR:** take Context and Alternatives from `plan.md` Decisions or from the human, and ask for anything missing; a one-paragraph ADR is fine. To supersede one, write a new ADR and change only the old ADR's status line to `Superseded by NNNN`.
- **Generated docs:** regenerate them from their source. If the regenerate command isn't known, report it instead of editing by hand.

**Done when:** every `stale` statement and every gap from step 2 is addressed.

### 4. Verify what you wrote

Apply step 2's run rule to every command and example in the new text. Check that every name and path exists. If you edited doc comments in source files, run `commands.lint` and `commands.typecheck`.

**Done when:** every command and example in the changed docs ran successfully, or is marked `unverified: <reason>`.

### 5. Present and commit

On the default branch, create `docs/<slug>` first. For a work item whose `deploy.md` isn't `done` (PR still open), commit on the work item's branch so the docs ship in the same PR. Show the human the diff and a short report (added, fixed, unverified). After approval, stage by path and commit `docs(<scope>): <summary>`.

**Done when:** the human approved and the change is committed.

## Outputs

- New or updated doc files in the project's existing locations.
- ADRs as `docs/adr/NNNN-<slug>.md`, unless the project already uses another location.
- A short report: added, fixed, `unverified: <reason>`.

## Constraints / guardrails

- Document only behaviour confirmed in the code, cited by `file:line`.
- Keep secrets, internal hostnames and credentials out of docs.
- An existing ADR is history: the only edit it gets is its status line.

## Quality checks / definition of done

- [ ] Every statement in scope is marked accurate, stale or unverified, with evidence.
- [ ] Every command and example in the changed docs was run under the step 2 rule, or is marked unverified with a reason.
- [ ] Every name, path and parameter matches the current code.
- [ ] Location, format and tone match the project's existing docs.

## Examples / references

```txt
Drift check, README.md:
- "Run `npm run dev`": stale, the script is now `pnpm dev` (package.json:12)
- "Set DATABASE_URL": accurate (src/config.ts:5)
- "Uploads limited to 10 MB": stale, the limit is 25 MB (src/routes/uploads.ts:9)
- "Run `make db-reset` to seed": unverified: not run (deletes data)
```
