# Contributing

Bug reports, fixes and new ideas are welcome. Open an issue before a large change, such as a new skill, a change to the
`.aidlc/` artifact format or to an approval gate.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately, as
[`SECURITY.md`](SECURITY.md) describes. Contributions are licensed under the [MIT License](LICENSE).

## Set up

You need Node 20 or later and git. There are no dependencies to install.

Fork the repository, clone your fork and create a branch from `main`.

## Make the change

Read [`AGENTS.md`](AGENTS.md) for the repo layout and the hard rules. The ones that most often matter:

- Behaviour lives in `skills/`. The agent and the adapters only point at skills.
- `skills/` holds markdown only. Scripts go in `scripts/`.
- A skill follows [`docs/skill-anatomy.md`](docs/skill-anatomy.md) and stays language-agnostic.
- Don't edit version numbers or `CHANGELOG.md` version sections. The release workflow does that.

## Check it

```sh
scripts/validate --complete           # static checks
scripts/check-install                 # every skill installs self-contained
node --test scripts/test/*.test.js    # tooling and hook tests
```

Add a test for a change to a script or a hook.

## Open a pull request

- Commit messages follow [Conventional Commits](docs/commits.md). CI checks every commit in the pull request.
- Keep one topic per pull request.
- Say what you tried live, and in which assistant.

A maintainer reviews and merges. Releases are described in [`docs/versioning.md`](docs/versioning.md).
