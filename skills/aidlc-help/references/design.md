# Design decisions

Why aidlc is built the way it is. "Not recorded" means no reason was written down: say so rather than supplying one. The named skill holds the behaviour.

## Background

The current design replaced an earlier, larger one because that flow was slow and token-heavy, wrote too much markdown, stalled on approvals and grew bloated context between phases.

## Context and handoffs

- **Heavy work runs in subagents; the main conversation holds gates and short summaries.** Why: running the whole lifecycle in one context bloats it. Cost: a subagent can't wait for a human, so it returns "awaiting human" and the main conversation asks. (`aidlc`, `aidlc-build`)
- **Files on disk are the only handoff.** Why: any step can resume in a new session, and assistants without subagents work too. (`aidlc`)
- **Review runs in a fresh context.** Why: the reviewer then reviews code it didn't write. (`aidlc-review`)
- **One todo list with checkboxes, no separate progress or handoff files.** Why: the earlier version had too much markdown to keep up. (`aidlc-plan`)

## Gates and autonomy

- **Only a human approves.** Why: not recorded. (`aidlc`)
- **After approving a spec or plan, the next step is offered, not run.** Why: not recorded. Only `aidlc-build auto` chains phases. (`aidlc-spec`, `aidlc-plan`)
- **Auto mode may approve fix slices for Critical and Required findings.** Why: so auto mode stops only at necessary gates. It never approves a review, and stops after `loop.maxAttempts` rounds. (`aidlc-build`)
- **Checkpoints pause for a human only when strongly needed.** Those are contract changes, migrations, risky paths, UX judgement and the first end-to-end path. Why: a pause is kept for where a person's judgement is strongly required. (`aidlc-plan`)

## Building and reviewing

- **Vertical slices, each leaving the build green.** Why: each is a complete, checkable path that fits one fresh context. (`aidlc-plan`)
- **Test first, one test then one implementation.** Why: a slice is proven, not assumed. A test that breaks on a pure refactor is coupled to the implementation. (`aidlc-build`)
- **No separate test phase.** Why: runtime proof happens inside build, slice by slice. (`aidlc-build`)
- **One review skill covers the spec match, quality, performance, security and contracts.** Why: replaces several small helper skills and personas in a lighter flow. The spec check stays separate because it can fail while the others pass. (`aidlc-review`)

## Specs and work items

- **Main specs per domain; each work item carries a delta.** Why: code and spec ship in one PR. Only touched behaviour is written, so nothing in them is guessed. (`aidlc-spec`, `aidlc-deploy`)
- **The delta is merged from the merge base.** Why: repeating the merge, for example after PR comments, gives the same result. (`aidlc-deploy`)
- **Finished work folders stay in place and are ignored.** Why ignored: old specs and plans can't leak into new work. Why the archive step was removed: not recorded. (`aidlc`)
- **Nothing under `.aidlc/work/` is committed without the human.** Why: committing these files is the human's choice; the reason for that default is not recorded. (`aidlc-deploy`)

## Packaging

- **Skills are the source of behaviour; adapters and the reviewer agent only point at them.** Why: not recorded.
- **Each skill is self-contained markdown with its own `references/`.** Why: `npx skills` installs only the skill folders. Cost: some rules are restated across skills.
- **No stack-specific commands in skills.** Why: the workflow is language-agnostic; a project's commands come from `aidlc-config.json`.
- **No scripts inside skills.** Why: not recorded.
- **No command files.** Why: a wrapper couldn't start a user-invoked skill.
- **`aidlc-` prefix on every skill but the router.** Why: avoids collisions with built-in commands such as `/review` and `/plan`.
- **Some skills only a person can start.** Why: not recorded. `aidlc-help` can be started by an assistant, so agents can ask it for context.
- **No `model` in skill or agent frontmatter.** Why: model names differ between assistants, and the choice belongs to the project.
- **One version for the whole bundle.** Why: skills ship together.
- **Each repo's config carries a setup version, separate from the release.** Why: updating aidlc doesn't touch a repo's files, so the repo has to say what it's missing. Most releases don't change the setup, so the number moves only when it does. (`aidlc-onboard`)
- **A setup that is behind is mentioned, not enforced.** Why: every setup change so far is optional, and stopping would block work in progress. Limit: only `aidlc` checks, not skills run directly. (`aidlc`)
- **Wiring isn't tracked per assistant.** Why: the config is shared, and per-person state doesn't belong in it. Each update checks the wiring of the assistant it runs in. (`aidlc-onboard`)

## Safety

- **Two hooks (plugin installs) enforce command rules and `.aidlcignore`.** One set of checks, with a small adapter per assistant. Limit: a hook sees the call, not what a program opens once it runs, so onboard offers the OS sandbox and branch protection is still advised. (`aidlc-onboard`)
- **Where an assistant can't ask from a hook, what needs approval is refused.** Why: the hook has no way to prompt there (Codex, OpenCode, and Cursor for file edits); the human runs it. (`aidlc-onboard`)
- **Force push and pushes to the default branch ask rather than deny.** Why: requested that way; `permissions.deny` still refuses.
