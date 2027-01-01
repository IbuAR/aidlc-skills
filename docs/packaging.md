# Packaging

Each skill is one folder, `skills/<name>/`, with its own `references/`. `npx skills` installs only those folders, so a
skill never names a file outside its own folder. There is no build or copy step.

## Install paths

- `npx skills add <owner>/aidlc-skills` — any assistant; skills are self-contained.
- Claude Code marketplace: `/plugin marketplace add <owner>/aidlc-skills`, then `/plugin install aidlc-skills@aidlc-skills`. The catalog is `.claude-plugin/marketplace.json`; its one entry has `source: "./"` and no `version`, so `plugin.json` stays the single source of truth.
- Plugin installs (Claude Code, Codex, Copilot CLI, Cursor, Antigravity) — bring the skills, the safety hooks and, except on Codex, the `aidlc-reviewer` agent. There are no command files; skills are the entry points.
- OpenCode — add `aidlc-skills@git+https://github.com/<owner>/aidlc-skills.git` to `"plugin"` in `opencode.json` for the hooks and the agent, and use `npx skills add` for the skills. Tested from a local path; the git form is not tested.
- Any other assistant, including Gemini CLI — `npx skills add`. Skills only.

### `npx skills` flags (checked against the real CLI, 2026-11-10)

There is no `--target` flag. Relevant flags: `-a/--agent <agents>`, `-s/--skill <skills>`, `-l/--list`,
`-g/--global`, `-y/--yes`, `--copy`. By default the CLI **symlinks** into agent directories, so a
self-containment check must use `--copy`, run from inside an empty directory:

```
mkdir "$tmp" && cd "$tmp" && npx skills add <path-to-repo> --copy -a claude-code -s '*' -y
```

## Adapters

Thin, per-assistant, never the source of behaviour:

| Assistant | Manifest | Hooks | Reviewer agent | Checked live |
| --- | --- | --- | --- | --- |
| Claude Code | `.claude-plugin/` | `hooks/hooks.json` | `agents/` | yes |
| Copilot CLI | `plugin.json` | `hooks/copilot.json` | `agents/` | yes, 1.0.115 |
| OpenCode | `package.json` | `hooks/opencode.js` | registered by the plugin | yes, 1.4.1 (not 2.x) |
| Codex | `.codex-plugin/` | `hooks/codex.json` | none: plugins cannot ship one | no |
| Cursor | `.cursor-plugin/` | `hooks/cursor.json` | `agents/` | no |
| Antigravity | `.antigravity-plugin/` | `hooks.json` | `agents/` | no |

"No" means built from the vendor's documentation and tested with recorded payloads only.

## Hooks

Both checks run before a tool call and read the project's own files. They live in `hooks/checks/`; `hooks/adapters/`
turns each assistant's tool call into one shape and the verdict into its answer.

- `command-safety`: matches every command a line would run against `commandSafety.requireApproval` (asks) and
  `permissions.deny` (refuses) in `.aidlc/aidlc-config.json`. Without a config it uses the default list in
  `docs/conventions.md`. A push to the default branch always asks. A line it cannot parse, or a config it cannot read, asks.
- `aidlc-ignore`: refuses a call that names a path in `.aidlcignore`, searches or copies a folder holding one, or runs
  inline code that mentions one. It asks before `.aidlcignore` or the config changes.

Where an assistant cannot ask, what needs approval is refused and you run it yourself:

| Assistant | "Ask" becomes |
| --- | --- |
| Claude Code, Copilot CLI | a prompt; Copilot refuses when nobody can answer, such as with `-p` |
| Antigravity | a prompt every time (`force_ask`) |
| Cursor | a prompt for shell commands, a refusal for file edits |
| Codex, OpenCode | a refusal |

A hook that fails blocks the call, as far as the assistant allows: Copilot CLI and Cursor let a call through when a hook
times out. Codex and Claude Code let it through if `node` is missing. Codex runs plugin hooks only after you trust them
(`/hooks`), and again after an update.

Neither check can see what a program opens once it runs. `aidlc-onboard` offers the OS sandbox for that. Branch
protection on the server is still the protection for the default branch.

## Contributor scripts

Live in `scripts/`, never shipped inside skills:

- `validate` — static checks (`--complete` also requires all 12 skills)
- `check-install` — installs the skills into an empty temp directory with `npx skills add --copy`, then checks that
  every skill was installed and has no dangling `references/` link
- `set-version` — set the bundle version in every manifest and roll `CHANGELOG.md`, then validate
- `next-version` — pick the next bump from Conventional Commits since the last `v*` tag
- `update-changelog` — refresh the generated Unreleased block from commits
- `changelog-section` — print one version's section of `CHANGELOG.md`, used as the GitHub Release body
- `check-commits` — lint commit messages (`--range` in CI, a file path for a `commit-msg` hook)

Frontmatter must be valid YAML for strict parsers. `npx skills` skips a skill whose frontmatter fails to parse, so
`validate` rejects an unquoted `: ` or ` #` inside a value (rule `frontmatter-yaml`).

Run the script tests with `node --test scripts/test/*.test.js`. Node 22 does not accept a bare directory argument.
