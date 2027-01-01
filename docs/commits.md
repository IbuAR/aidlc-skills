# Commit messages

This repo uses [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).

```
<type>(<scope>)?: <subject>

<body, optional>

<footers, optional>
```

## Types

| Type | Use for | Release bump |
| --- | --- | --- |
| `feat` | A new skill, agent, hook, checklist or behaviour | minor |
| `fix` | A bug fix in a skill, script or doc | patch |
| `docs` | Docs only | none |
| `refactor` | Restructure without changing behaviour | none |
| `perf` | Faster tooling or smaller skills | patch |
| `test` | Tooling tests | none |
| `build` | Packaging, adapters | none |
| `ci` | CI configuration | none |
| `style` | Formatting only | none |
| `chore` | Everything else, including release commits | none |
| `revert` | Reverting an earlier commit (also git's `Revert "..."` header) | patch |

A `!` after the type or scope (`feat(plan)!: ...`), or a `BREAKING CHANGE: ...` footer, marks a breaking change and means a **major** bump, or **minor** while the version is `0.x`. A revert is never breaking. Breaking means: a change to the `.aidlc/` artifact format, approval gates, or a skill rename or removal. See `docs/versioning.md`.

## Rules

- Type is lowercase and one of the list above.
- Scope is optional: a skill name without the `aidlc-` prefix (`plan`, `build`), or an area (`scripts`, `docs`).
- Subject is imperative, does not end with a period, and the header is at most 72 characters.
- Blank line between header and body.
- Merge, git `Revert "..."` and `fixup!`/`squash!` commits are exempt from these rules. Reverts still release a patch.

Examples: `feat(review): add a data-migration checklist`, `fix(scripts): reject YAML-invalid frontmatter`, `chore(release): 0.2.0`.

## Checking

`scripts/check-commits` runs in CI over every commit in a pull request. History before this policy is not checked.

To check locally on every commit, install it as a git hook:

```
printf '#!/bin/sh\nnode scripts/check-commits "$1"\n' > .git/hooks/commit-msg && chmod +x .git/hooks/commit-msg
```

Or check a range by hand: `scripts/check-commits --range origin/main..HEAD`.
