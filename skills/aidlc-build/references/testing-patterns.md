# Testing patterns

Language-neutral. Use the project's own test framework and conventions; these are the shapes to aim for. Examples are pseudocode.

## Structure: arrange, act, assert

One behaviour per test, in three visible parts.

```txt
test "unknown email still returns 202 and sends nothing":
    # arrange
    mailer = FakeMailer()
    app = make_app(mailer=mailer)
    # act
    response = app.post("/password-reset", {email: "nobody@example.com"})
    # assert
    expect(response.status).to_equal(202)
    expect(mailer.sent).to_be_empty()
```

## Naming

Name the behaviour and the condition, not the function: `rejects expired reset links`, not `test_validate_token_2`. A failing test name should read as the bug report.

## Test sizes

| Size | Touches | Use for |
| --- | --- | --- |
| Unit (~80%) | one module, in memory | logic, edge cases, error paths |
| Integration (~15%) | real database, file system, or local service | queries, wiring, serialisation |
| End-to-end (~5%) | the running app through its public interface | the main user paths, checkpoint validation |

Write the test at the highest seam the spec agreed on; drop to a smaller size for edge cases that would be slow or awkward up there.

## Mocking

- Mock only at system boundaries: network, clock, randomness, third-party APIs, email/SMS.
- Prefer fakes (small working in-memory versions) over mocks that assert call sequences.
- Never mock the code under test or your own modules' internals.

```txt
Bad:  mock(user_repo.find).returns(user); mock(token_service.create).returns("t")   # tests the wiring, not the behaviour
Good: repo = InMemoryUserRepo([user]); clock = FixedClock("2026-12-07T10:00Z")
```

## Expected values

Take them from the spec, a literal, or a worked example. Never recompute them the way the code does, or the test passes when both are wrong.

```txt
Bad:  expect(price(order)).to_equal(order.qty * order.unit * (1 - DISCOUNT))
Good: expect(price(order(qty=3, unit=10.00))).to_equal(27.00)    # 10% discount, from spec criterion 2
```

## Anti-patterns

- Tests with no assertion, or one that can't fail.
- Tests that depend on run order, wall-clock time, or the network.
- Asserting on private state instead of observable behaviour.
- Sleeping to wait for async work; wait on a condition with a timeout instead.
- Snapshots so large nobody reads the diff.
- Deleting or weakening a failing test to get green.
