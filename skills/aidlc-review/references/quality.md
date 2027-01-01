# Quality checklist

Apply the sections that fit the change. The repo's own standards and lint config win over this list; skip anything the linter enforces. Examples are pseudocode.

## Correctness

- [ ] Edge cases handled: empty, null/missing, zero, one, many, max size, duplicates, unicode, time zones.
- [ ] Boundaries right: off-by-one, inclusive vs exclusive ranges, rounding.
- [ ] State changes are consistent: partial failure leaves no half-written data (transaction or compensating step).
- [ ] Concurrency: shared state is guarded; check-then-act races are closed.

```txt
Bad:  if not exists(user.email): create(user)        # two requests can both pass the check
Good: create(user) with a unique constraint; on conflict → 409
```

## Error handling

- [ ] Errors are handled where something useful can be done, and propagated otherwise; none are swallowed.
- [ ] Messages say what failed and with which input (no secrets).
- [ ] External calls have timeouts, and retries only where the operation is idempotent.

```txt
Bad:  try: send_email(u) except: pass
Good: try: send_email(u) except MailError as e: log.warning("reset email failed", user_id=u.id, err=e); raise
```

## Readability and structure

- [ ] Names say what a thing is or does (`reset_token`, not `tkn`; `is_expired`, not `check`).
- [ ] Functions do one thing; deep nesting is flattened with early returns.
- [ ] No dead code, commented-out code, or debug output left behind.
- [ ] Duplication removed only where the copies change for the same reason.
- [ ] Fits the module boundaries and patterns already in the codebase; no speculative abstraction ("in case we need it later").

```txt
Bad:  def process(d, f=True): ...           # what is d? what does f switch?
Good: def send_reset_email(user, *, dry_run=False): ...
```

## Tests

- [ ] Each acceptance criterion has a test at its agreed seam, through the public interface.
- [ ] Expected values are independent of the code under test (literals or worked examples).
- [ ] Tests would fail if the behaviour broke: no assertion-free tests, no tautologies.
- [ ] Mocks only at system boundaries (network, clock, third-party APIs).

```txt
Bad:  assert hash(pw) == hash(pw)                    # always true
Good: assert login("a@b.c", "new-password").ok is True
```

## Dependencies

- [ ] New dependencies are needed (not a few lines of code), maintained, and license-compatible.
- [ ] The lockfile changed only as expected.

## Severity guide

- Critical: data loss, broken behaviour on a main path.
- Required: incorrect edge case, swallowed error, missing test for an acceptance criterion.
- Optional: structure or naming that would help but isn't wrong.
- Nit: style the linter doesn't catch.
