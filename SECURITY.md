# Security policy

## Reporting a vulnerability

Do not open a public issue. Report it privately through
[GitHub private vulnerability reporting](https://github.com/IbuAR/aidlc-skills/security/advisories/new).

Say which assistant and version you used, what you ran, what happened and what you expected. Remove real secrets from
anything you paste.

You should get a reply within 7 days. This is a single-maintainer project, so fixes are made as time allows, and you
will be told where yours stands. Please give a fix a chance to ship before you publish the details.

## Supported versions

Only the latest release gets security fixes.

## Scope

In scope:

- A way past the `command-safety` or `aidlc-ignore` hook that the limits below don't already cover.
- A skill or agent instruction that leads an assistant to run a denied command, skip a human approval or expose a secret.
- A weakness in the release workflow or in what an install brings onto your machine.

Known limits, not vulnerabilities:

- A hook sees the call, not what a program opens once it runs. A test run or a script file can still read `.env`. Use
  your assistant's sandbox to close that.
- Skills are instructions to a language model, not an enforcement boundary. Keep branch protection on your server.
- Some adapters are built only from vendor documentation and have not been tried live. See
  [`docs/packaging.md`](docs/packaging.md).
