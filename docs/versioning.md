# Versioning

One semantic version for the whole bundle. Skills ship together, so there is no per-skill version.

## Source of truth

`plugin.json` holds the version. the `plugin.json` files in `.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/` and `.antigravity-plugin/` must carry the same value. Never edit these by hand: run

```
scripts/set-version <x.y.z|major|minor|patch> [--dry-run]
```

It updates every manifest, moves `## [Unreleased]` in `CHANGELOG.md` into a dated section for the new version, then runs `scripts/validate`.

## What counts as a bump

| Bump | When |
| --- | --- |
| major | A change to the `.aidlc/` artifact format, approval gates, or a skill rename or removal that breaks existing projects |
| minor | A new skill, agent, hook or checklist; new behaviour that is backward compatible |
| patch | Wording, bug fixes, tooling changes |

While the version is `0.x`, a minor bump may break compatibility.

Commit types map to bumps (`feat` minor, `fix`/`perf`/`revert` patch, breaking major, or minor while `0.x`); see `docs/commits.md`. Release commits are `chore(release): X.Y.Z`.

## Setup version

`version` in a project's `.aidlc/aidlc-config.json` is separate from the release. It says which setup changes the repo has had, so `aidlc` can tell that a repo is behind and `aidlc-onboard update` can add only what's missing.

When a PR changes what `aidlc-onboard` writes or wires (a config key, a default safety rule, the `## aidlc` block, assistant files):

1. Add the change to `skills/aidlc-onboard/references/setup-changes.md`, under a new `## Version <n>`. If the newest version hasn't been released yet, add it there instead.
2. For a new version, set the number in the config templates in `skills/aidlc-onboard/SKILL.md` and `docs/conventions.md`, and in `skills/aidlc/SKILL.md`.

`scripts/validate` checks that these agree (`setup-version`). It can't tell that a setup change was made without an entry.

## Releasing: the release PR

`.github/workflows/release.yml` runs on every push to `main` and does one of two things:

1. **`plugin.json`'s version has no tag yet** (the release PR was just merged): it tags `vX.Y.Z` and creates the GitHub Release. The body is that version's section of `CHANGELOG.md`, printed by `scripts/changelog-section`.
2. **Otherwise** it opens or updates the release PR from branch `release/next`:
   - `scripts/next-version` reads the Conventional Commits since the last `v*` tag: `feat` minor, `fix`/`perf`/`revert` patch, breaking major (minor while the version is `0.x`). `docs`, `test`, `ci`, `chore`, `style`, `refactor` and `build` alone release nothing, and an open release PR is closed.
   - `scripts/update-changelog` writes the notes (Breaking changes, Added, Fixed, Reverted) under `## [Unreleased]`, and `scripts/set-version` turns them into the dated section with compare links and updates every manifest.
   - The branch is rebuilt from `main` each time, so the PR always reflects everything merged so far. Its CI runs like any other PR.

**Merging the release PR is the release.** Review the version and changelog in the PR; edit `CHANGELOG.md` on that branch if you want to reword anything. Hand-written notes you keep under `## [Unreleased]` on `main` (outside the `<!-- unreleased -->` markers) are carried into the new section.

To force a version, run Actions > release > Run workflow with `bump` set to `major`, `minor`, `patch` or `x.y.z`; `auto` is the default.

There is no separate upload step. The Claude Code marketplace is this repository (`.claude-plugin/marketplace.json`), and `npx skills add` and the other plugin installs pull from it too, so the tag is the release. The catalog entry omits `version`; Claude Code reads it from `plugin.json`, which `set-version` keeps current.

Preview locally: `scripts/next-version` (the bump) and `scripts/update-changelog` (rewrite Unreleased).

## One-time setup

1. **GitHub App.** Settings > Developer settings > GitHub Apps > New. Permissions: Contents read/write, Pull requests read/write. No webhook. Install it on this repo. Generate a private key.
2. **Secrets and variables.** Repo Settings > Secrets and variables > Actions: the variable `RELEASE_APP_CLIENT_ID` (the app's Client ID, on its General page) and the secret `RELEASE_APP_PRIVATE_KEY` (the whole `.pem`). The workflow mints a token from them. `GITHUB_TOKEN` is not used for pushes, because it cannot bypass rulesets and PRs it opens do not trigger CI.
3. **Branch ruleset** (Settings > Rules > Rulesets > New branch ruleset), enforcement Active, target the default branch:
   - Bypass list: the **Repository admin** role (the owner) and the release app.
   - Rules: Restrict updates, Restrict deletions, Block force pushes, Require status checks (`checks`).
4. **Tag ruleset** (New tag ruleset), target `v*`: Restrict creations, updates and deletions, with the same bypass list.
5. **Baseline.** Nothing else is needed for the first release: on the first push to `main`, if `plugin.json` says `0.1.0` and there is no `v0.1.0` tag, the workflow tags and publishes it.

Without the ruleset, nothing else changes: the app token simply pushes as usual.

## Checks

`scripts/validate` reports:

- `version-semver`: `plugin.json` has no valid `version`.
- `version-sync`: another manifest differs from `plugin.json`.
- `changelog-version`: `CHANGELOG.md` has no section for the current version.
- `marketplace-shape`, `marketplace-plugin`, `marketplace-version`: the catalog is malformed, lacks an entry for this plugin, does not use `source: "./"`, or carries a version that differs from `plugin.json`.
