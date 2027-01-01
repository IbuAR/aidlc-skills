---
name: aidlc-interview
description: Interviews the user one question at a time until their intent is clear enough to spec. Use when an ask lacks who, why, success or the binding constraint, when you are about to fill in a requirement silently, or when the user says "interview me" or "grill me".
---

# Interview

## Purpose

Find out what the user actually wants, not what they think they should want, before any spec, plan or code exists. The output is a confirmed statement of intent that `aidlc-spec` turns into `spec.md`.

## When to use

- The ask is missing at least one of: **who** it's for, **why** now, what **success** looks like, the binding **constraint**.
- The ask names a convention ("a dashboard", "make it faster") instead of an outcome.
- Two reasonable goals are in tension (simple vs flexible, cheap vs fast) and the user hasn't picked one.
- The user asks to be interviewed or grilled.

**Not for:** unambiguous mechanical changes (rename, typo, format), pure information requests, or non-interactive runs (`aidlc loop`, CI, scheduled tasks). In a non-interactive run, report the gap as a blocker instead of guessing.

## Inputs / prerequisites

- The user's ask, in their words. When the router invokes this skill after `aidlc new` and the only ask is the slug, ask for the ask first.
- The work folder path, when invoked by the router, to pass on to `aidlc-spec`.
- `.aidlc/context.md` and the code, if present.
- A live user who can answer.

## Steps

**Context:** runs in the main conversation; it needs the human for every step. Codebase lookups can go to a subagent that returns only the facts asked for.

### 1. Hypothesize with a confidence number

Write your current best read in one sentence, plus an honest confidence and what's missing:

```txt
HYPOTHESIS: You want standup to answer "are we on track?" without anyone preparing slides.
CONFIDENCE: ~30%, missing: who reads it, what "on track" means, how often
```

If confidence is already ~95%, go straight to step 3.

**Done when:** the hypothesis, confidence and missing items are in your first reply.

### 2. Ask one question at a time, each with a guess

```txt
Q: <one focused question, worded so "yes" accepts your guess>
GUESS: <your answer, and the reasoning behind it>
```

After each answer, update `CONFIDENCE: ~N%, missing: …`, then ask the next question. Order questions so each answer can reshape the next. Facts about the codebase are yours to find: search or read the code, then ask only about decisions. Occasionally guess in a direction you expect them to push back on, so agreement isn't just politeness.

When an answer sounds like best-practice talk ("scalable", "clean", "the standard way", "I should probably…"), ask: *"If you didn't have to justify this to anyone, what would you actually want?"*

After 3 rounds with no rise in confidence, say so and ask whether to step back. Something foundational is missing.

**Done when:** you can write the next three questions with the user's likely answers and expect no surprises (~95%).

### 3. Restate the intent

Restate in the user's words:

```txt
- Outcome:      <one line>
- User:         <who benefits>
- Why now:      <what changed>
- Success:      <how we know it worked, measurable where possible>
- Constraint:   <the binding limit>
- Out of scope: <what we're not doing, and why>
Yes / no / refine?
```

**Done when:** all six lines are filled, and Out of scope is not empty.

### 4. Get an explicit yes, then stop

- "Whatever you think": re-ask as two concrete options.
- "Sounds good", "sure", silence: ask "anything you'd refine?"
- A correction: fold it in and restate.

On an explicit yes, deliver the confirmed intent, offer `aidlc-spec` as the next step, and end your turn.

**Done when:** the user has said yes to the restate and your turn has ended.

## Outputs

A **confirmed statement of intent** (the six lines from step 3), in the conversation. No file is written. `aidlc-spec` maps it:

| Intent line | `spec.md` section |
| --- | --- |
| Outcome, User, Why now | Objective |
| Success | Success criteria (made testable there) |
| Constraint | Boundaries, or Implementation decisions |
| Out of scope | Out of scope |

## Constraints / guardrails

- One question per message. Batching lets the user skim, and locks in framing before earlier answers arrive.
- Spec, plan and code wait for the explicit yes, in a later turn.

## Quality checks / definition of done

- [ ] The first reply stated a hypothesis with a confidence number.
- [ ] Every question was asked alone, with a guess attached, and confidence was updated after each answer.
- [ ] Codebase facts were looked up, not asked.
- [ ] The restate has all six lines, including Out of scope with a reason.
- [ ] The user gave an explicit yes, and the turn ended without starting downstream work.

## Examples / references

```txt
HYPOTHESIS: You want to stop losing customer replies that land in the shared inbox.
CONFIDENCE: ~40%, missing: who triages, what "losing" means, current volume

Q: When a reply gets lost, is it read but never answered?
GUESS: Yes. Several people see it, and each assumes someone else will reply.
```
