# aidlc-skills

[![ci](https://github.com/IbuAR/aidlc-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/IbuAR/aidlc-skills/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/IbuAR/aidlc-skills)](https://github.com/IbuAR/aidlc-skills/releases)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A language-agnostic agentic workflow framework, shipped as [Agent Skills](https://agentskills.io) for any coding assistant.

**Workflow:** Interview or Spike → Spec → Plan → Build → Review → Deploy.

You approve the spec, the plan and the review. Code is built test-first in small slices, each proved by running it, and
reviewed in a fresh context. Heavy work runs in subagents, so the main conversation holds only gates and short summaries.

## Install

Any assistant that reads Agent Skills:

```sh
npx skills add IbuAR/aidlc-skills
```

Claude Code plugin marketplace:

```
/plugin marketplace add IbuAR/aidlc-skills
/plugin install aidlc-skills@aidlc-skills
```

Copilot CLI plugin marketplace:

```sh
copilot plugin marketplace add IbuAR/aidlc-skills
copilot plugin install aidlc-skills@aidlc-skills
```

Codex, Cursor and Antigravity: install this repository as a plugin with the assistant's own plugin command or settings.

OpenCode: run `npx skills add` for the skills, and add the plugin to `opencode.json` for the hooks and the reviewer:

```json
{ "plugin": ["aidlc-skills@git+https://github.com/IbuAR/aidlc-skills.git"] }
```

Skills are self-contained markdown with no scripts. A plugin install also brings two safety hooks and the
`aidlc-reviewer` agent (not in Codex, where `aidlc-onboard` offers to add it). What has been tried live and what is built
only from vendor documentation is listed in [`docs/packaging.md`](docs/packaging.md).

There are no separate command files. Run a skill by its own name. With the Claude Code plugin, add the plugin prefix,
for example `/aidlc-skills:aidlc-onboard`. Where this README says `aidlc next`, type `/aidlc-skills:aidlc next`.
The router and the other skills that only you can start don't run from the plain words.

## Updating

1. Update the plugin with your assistant's plugin manager, or run `npx skills add` again for a skills-only install.
2. In each onboarded repo, run `aidlc-onboard update` when `aidlc` says the setup is behind. It offers only what's new,
   such as model choice, shows the diff and keeps your edits. It doesn't re-run the baseline.

Skipping step 2 doesn't stop any work.

## Quick start

1. **Onboard once per repo.** Run `aidlc-onboard`. It detects your commands, records a test baseline, marks risky
   paths and writes `.aidlc/aidlc-config.json`, `.aidlc/context.md` and `.aidlcignore`.
2. **Start a work item.** Run `aidlc new <slug>`. It creates a `feat/<slug>` or `fix/<slug>` branch and a work folder.
3. **Follow the flow.** `aidlc` shows where you are, `aidlc next` runs the next step, and `aidlc loop` builds every
   ready slice, reviews it in a fresh subagent and fixes blocking findings until a gate needs you.

## Skills

| Skill | Started by | Does |
| --- | --- | --- |
| `aidlc` | you | Where a work item is, approvals, dropping, next step |
| `aidlc-onboard` | you | Config, project context and test baseline; `update` adds what a newer aidlc brings |
| `aidlc-spike` | you | Answers one question on a throwaway branch → `findings.md` |
| `aidlc-explain` | you | Explains a project, module or flow |
| `aidlc-docs` | you | Writes or improves docs, checked against the code |
| `aidlc-help` | you or the assistant | Answers what aidlc is, how it works and why |
| `aidlc-interview` | the assistant | Confirms intent before a spec |
| `aidlc-spec` | the assistant | Intent → approved `spec.md` |
| `aidlc-plan` | the assistant | `spec.md` → `plan.md`, `todo.md` |
| `aidlc-build` | the assistant | Test-first slices; `auto` loops build → review → fix until a necessary gate |
| `aidlc-review` | the assistant | Fresh-context review → `review.md`, fix slices |
| `aidlc-deploy` | the assistant | Merges spec changes into the main specs; PR or deploy command → `deploy.md`; watches the PR |

## Models per step

`aidlc-onboard` asks whether to use different models for different steps, for example a stronger one to plan and review
and a faster one to build. The answers go in `.aidlc/aidlc-config.json`, grouped by assistant because model names differ:

```json
"models": {
  "claude-code": { "plan": "opus", "build": "sonnet", "review": "opus" }
}
```

Plan, build, review and spike run in subagents, which start on the model you set where the assistant allows it. Interview,
spec and most of deploy run in your conversation, so `aidlc` reminds you to switch. Steps you leave out use the session's
model.

## What it writes in your project

```
.aidlc/
  aidlc-config.json      commands, safety rules, contracts, risky paths, models
  context.md             project map and test baseline
  work/<date-slug>/      findings.md, spec.md, plan.md, todo.md, review.md, deploy.md
  specs/<domain>/spec.md how the system behaves today; each work item merges its changes in before its PR
.aidlcignore             secrets and never-edit paths
```

No skill commits anything under `.aidlc/work/` on its own. Commit `.aidlc/specs/`: `aidlc-deploy` updates it on the work
item's branch, so the spec ships with the code. Formats are in [`docs/conventions.md`](docs/conventions.md).

## Safety hooks (plugin installs)

- `command-safety` asks before the commands in `commandSafety.requireApproval` (any flag order or spelling) and before
  any push to the default branch, and refuses those in `permissions.deny`.
- `aidlc-ignore` refuses file tools, searches and shell commands that would show or change a path in `.aidlcignore`,
  and asks before the safety files themselves change.

Codex and OpenCode can't ask from a hook, so what needs approval is refused there and you run it yourself. Cursor can
ask only for shell commands.

A hook sees the call, not what a program opens once it runs: a test run or a script file can still load `.env`. To close
that, `aidlc-onboard` offers the assistant's sandbox where it has one (in Claude Code, `denyRead` rules that the operating
system enforces). Turn on branch protection on the server too.

## Docs

| Doc | Covers |
| --- | --- |
| [`docs/conventions.md`](docs/conventions.md) | Flow, context split, `.aidlc/` layout, artifact formats, config, git |
| [`docs/skill-anatomy.md`](docs/skill-anatomy.md) | SKILL.md format and naming |
| [`docs/packaging.md`](docs/packaging.md) | Adapters, install paths, hooks |
| [`docs/commits.md`](docs/commits.md) | Conventional Commits rules |
| [`docs/versioning.md`](docs/versioning.md) | Bundle semver, changelog, release workflow |

## Contributing

Contributions are welcome. Start with [`CONTRIBUTING.md`](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately, as [`SECURITY.md`](SECURITY.md) describes.

## License

MIT
