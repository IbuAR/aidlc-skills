---
name: aidlc-spec
description: Writes spec.md for a work item before any code, covering objective, user stories, success criteria, scope, affected contracts, the changes to the main specs, testing seams, open questions with recommendations, and the decisions made on them. Use when starting any feature, change or bug fix, after aidlc-interview or aidlc-spike, when an idea needs pinning down, or when changing an existing feature (delta spec).
---

# Spec

## Purpose

Turn an intent into an approved `spec.md`: what we're building, for whom, how we'll know it works, what we're not doing, and every decision made along the way. `aidlc-plan` plans from it; `aidlc-review` checks the code against it. Its `## Spec changes` section is the delta that `aidlc-deploy` merges into the main specs, `.aidlc/specs/<domain>/spec.md`, which describe how the system behaves today.

## When to use

Three ways in:

- **After `aidlc-interview`:** a confirmed statement of intent is in the conversation.
- **After `aidlc-spike`:** a `findings.md` exists; write `spec.md` into the same work folder.
- **Directly:** the ask is clear enough to fill the Objective without guessing.

Also: a delta spec for a change to an existing feature, or a revision the human asks for. Every work item gets a spec, scaled to its size: a one-slice fix gets Objective, one success criterion, Out of scope, `Spec changes` and `Contracts affected: none`.

**Not for:** discovering what the user wants. If who, why, success or constraint is unclear, run `aidlc-interview` first.

## Inputs / prerequisites

- The work folder `.aidlc/work/<YYYY-MM-DD>-<slug>/`, on branch `feat/<slug>` or `fix/<slug>`, picked from the kind of change. Coming from a spike, create that branch from where you are; `findings.md` comes along whether or not it's committed.
- The confirmed intent, `findings.md`, or the ask. If the intent should exist but isn't in this conversation, ask the user to paste it or rerun `aidlc-interview`.
- The main specs of the domains the change touches, `.aidlc/specs/<domain>/spec.md`, if they exist.
- `.aidlc/aidlc-config.json` (`contracts`, `risk.high`), `.aidlc/context.md` if present, and the code in the affected area. Ignore a finished work folder (`deploy.md` `done`, or `spec.md`/`findings.md` `dropped`) unless the user points at it.

## Steps

**Context:** runs in the main conversation, since assumptions, seams and open questions need the human. Step 1's code reading can go to a subagent that returns the affected modules, risky paths and public interfaces.

### 1. Explore the affected area

List `.aidlc/specs/` and read the main specs of the affected domains. Then read the code the change touches: entry points, modules, existing tests and their patterns. Note any `risk.high` path, `contracts` entry, or public interface not yet in `contracts`. Where a main spec and the code disagree, the code shows what happens today: note it as an open question (fix the code, or correct the spec with a `MODIFIED` or `REMOVED` entry). If the ask bundles capabilities that could ship separately, propose one work item each.

**Done when:** you can name the affected domains and modules, and the risky paths and public interfaces touched.

### 2. Check assumptions and seams

Send one message with numbered **ASSUMPTIONS** (leave out what the intent or findings already settle) and the proposed testing **SEAMS** (public interfaces that observe the behaviour, highest first; one line each: interface · catches · misses). End your turn.

**Done when:** the user has replied and corrections are folded in.

### 3. Write `spec.md`

Use the template in Outputs, `status: draft`. Map the intent: Outcome, User, Why now → Objective; Success → Success criteria; Constraint → Boundaries; Out of scope → Out of scope. From a spike, carry its Answer and Evidence into Objective and Risks, and cite `findings.md`.

- Number success criteria and make each testable ("faster" becomes "p95 search < 300 ms on the staging dataset").
- Implementation decisions name modules and interfaces, never file paths or code.
- **Spec changes:** for each affected domain, list the requirements this work item adds, modifies or removes, in the format under Outputs. Cover behaviour a user or caller can observe, not implementation. Use an existing domain where one fits; otherwise propose a new one (a feature area such as `auth`) as an open question. Don't write requirements for existing behaviour the change doesn't touch. For a refactor, or a fix that restores behaviour the main spec already states, write `none` and why.
- Every remaining ambiguity becomes an open question with a recommendation and its reason.

**Done when:** every section is filled or marked "none" with a reason.

### 4. Present and resolve open questions

Present a five-line summary and list each open question with its recommendation. For each, the user can **accept** the recommendation, **choose** an alternative, or **ignore** it with a reason. End your turn.

**Done when:** the spec is written and presented, and your turn has ended.

### 5. On the user's reply

- Move each resolved question to `## Decisions` as `D<n> (Q<n>): <decision> · accepted recommendation | chose alternative | ignored: <reason> · <date>`, and update the sections it affects.
- **Approval** is only possible once Open questions is empty. On an explicit approval: set `status: approved` and bump `updated`. Committing `spec.md` is up to the user.
- After approval, offer the next step in one line (`aidlc next`). Don't run it.
- **Changes:** revise and repeat step 4. If an approved spec changes and `plan.md` exists, set `plan.md` and `todo.md` back to `draft`, add `replan: spec changed <date>` to `plan.md`'s frontmatter, and say the plan needs revising.

**Done when:** the spec is approved, or revised and presented again.

## Outputs

`.aidlc/work/<YYYY-MM-DD>-<slug>/spec.md`:

```markdown
---
work: 2026-12-07-password-reset
artifact: spec
status: draft
updated: 2026-12-07
---
# Spec: <title>

## Objective            (outcome, user, why now; cite findings.md if from a spike)
## User stories         (1. As a <user>, I want <capability>, so that <benefit>)
## Success criteria     (1. … numbered, specific, testable)
## Out of scope         (what, and why deferred)
## Spec changes         (delta to the main specs, per domain; or "none" with a reason)
## Contracts affected   (each touched entry or new public interface: change · breaking yes/no · if breaking: version | migrate callers | don't break; or "none")
## Implementation decisions   (modules, interfaces, schema changes; no file paths)
## Testing decisions    (agreed seams: what each catches and misses)
## Boundaries           (Always / Ask first / Never, for this work item)
## Risks
## Open questions       (- Q<n>: <question> · recommend: <answer> (<why>))
## Decisions            (- D<n> (Q<n> | PR #<n> comment): <decision> · <how resolved> · <date>)
```

**`## Spec changes`:** one `###` heading per domain. A requirement's name is unique in its domain, and `MODIFIED` and `REMOVED` use the exact name from the main spec. `MODIFIED` gives the complete new text and scenarios, not only the difference.

```markdown
## Spec changes
### auth
- ADDED **Reset link expiry**: Reset links expire after 1 hour.
  - Given a link older than 1 hour, when it's opened, then it's rejected
- MODIFIED **Failed sign-in**: Five failed sign-ins lock the account for 15 minutes. (was: 10 failed sign-ins)
  - Given 5 failed sign-ins, when a sixth is tried, then it's refused
- REMOVED **Security questions** (replaced by reset links)
```

**Delta spec:** add `## Current behaviour` above User stories, written from the code. User stories cover only new behaviour, and Success criteria include at least one `Unchanged:` item.

## Constraints / guardrails

- Planning and coding start only after approval, in a later turn.
- Commands live in `aidlc-config.json`; don't copy them into the spec.
- Decisions are append-only: a reversed decision gets a new entry that cites the old one. Appending a decision (e.g. from a PR comment via `aidlc-deploy`) keeps the spec approved, and so does updating `## Spec changes` to match that decision; any other change sends it back to `draft`.
- Never edit `.aidlc/specs/` here. Only `aidlc-deploy` writes the main specs, from the approved delta.

## Quality checks / definition of done

- [ ] Every success criterion is numbered and checkable by a test or a runtime observation.
- [ ] Out of scope is filled in.
- [ ] Every touched public interface is under Contracts affected, with a decision for each breaking change.
- [ ] Spec changes covers every observable behaviour change by domain, or says `none` with a reason; `MODIFIED` and `REMOVED` names exist in the main spec.
- [ ] Seams were agreed with the user.
- [ ] Open questions is empty, and each resolution is recorded under Decisions.
- [ ] `approved` only on an explicit approval.

## Examples / references

```txt
## Open questions
- Q2: Should reset links be single-use? · recommend: yes (a leaked link could be replayed)

User: "accept Q2, ignore Q3, we're not doing SMS this quarter"

## Decisions
- D1 (Q2): Reset links are single-use · accepted recommendation · 2026-12-07
- D2 (Q3): SMS reset · ignored: not in scope this quarter · 2026-12-07
```
