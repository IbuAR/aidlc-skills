# Setup changes

What each setup version added, for `aidlc-onboard update`. Newest first. Version 1 is any setup written before this list existed. Such a repo may already have some of what's below.

Each change says how to tell it's already in place, what to do, and what declining it means.

## Version 2

### Model per step

- **In place when:** `models` in the config has a block for the assistant you're running in.
- **Do:** add `"models": {}` if the key is missing, then ask as in onboard step 6.
- **If declined:** every step uses the session's model.

### `## aidlc` block

- **In place when:** the block in `AGENTS.md` or `CLAUDE.md` has the workflow in one line and mentions `aidlc-help`.
- **Do:** add the missing lines, as described in onboard step 7. Leave the rest of the block as it is.
- **If declined:** agents that never open a skill won't know the workflow, or where to ask about it.

### Main specs folder

- **In place when:** `.aidlc/specs/` exists and git doesn't ignore it (`git check-ignore .aidlc/specs/x/spec.md` prints nothing).
- **Do:** create the folder and leave it empty. If git ignores it, offer the `.gitignore` change.
- **If declined:** `aidlc-deploy` creates the folder when it's needed, but ignored specs don't ship with the code.

### Assistant wiring

Checked on every update, even when the version is current, because it differs by assistant.

- **In place when:** the assistant's native ignore file, where it has one (`.cursorignore`, `.geminiignore`), covers the patterns in `.aidlcignore`. In Codex, `.codex/agents/aidlc-reviewer.toml` also exists.
- **Do:** offer what's missing, as in onboard step 7, and test each rule you add. In Codex, also say that plugin hooks run only after the human trusts them in `/hooks`.
- **If declined:** the plugin's hooks, where installed, still apply. In Codex, review runs in another fresh subagent.
