# Deploy checklist

Work through each section; mark items done or n/a in `deploy.md`.

## Pre-deploy

- [ ] Review approved; full checks green on the branch; CI green on the PR.
- [ ] Version bumped and changelog entry written, if the project uses them (follow the existing scheme, e.g. semver: breaking → major, feature → minor, fix → patch).
- [ ] Database migrations are backward compatible with the currently running code (expand first, contract in a later release), and tested on a copy of real-shaped data.
- [ ] New config and env vars exist in every target environment, with safe defaults.
- [ ] Secrets are set in the platform's secret store, not in the repo.
- [ ] Risky behaviour is behind a feature flag where the project has flags; the flag defaults to off.
- [ ] Public contract changes are versioned or announced to callers, as `spec.md` decided.

## Git and PR

- [ ] Branch is `feat/<slug>` or `fix/<slug>`, history intact (no rebase or force-push).
- [ ] PR title follows the repo's convention; the body has the objective, slice list, decisions, rollout and rollback.
- [ ] Required checks and reviewers are those the repo's branch protection expects.

## Rollout options

| Option | When |
| --- | --- |
| Full | Low-risk change, easy rollback |
| Feature flag | Behaviour change you want to switch off without a deploy |
| Staged / canary | Risky change on a busy path; watch a small share of traffic first |
| Staging first | The project has a staging environment; run the health check there before production |

## Rollback

- [ ] The exact undo is written down: revert commit and redeploy, previous release/image tag, flag off, or the platform's rollback command.
- [ ] Migration rollback is stated, or the reason it isn't needed (expand-only change).
- [ ] Rollback triggers are concrete, e.g. error rate above X% for 5 minutes, health check failing, a named alert.

## Observe

- [ ] Health check: a URL or command and the expected result.
- [ ] What to watch: error rate, latency, the business metric this change affects, relevant logs.
- [ ] For how long, and what healthy looks like.

## CI/CD

- [ ] The pipeline that deploys on merge is identified (workflow file and job name).
- [ ] Failing CI is diagnosed from the job log before any change; flaky tests are reported, not silently retried.
