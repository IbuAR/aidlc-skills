# Performance checklist

Apply the sections that fit the change. Flag a problem only when the code path is realistic at the project's scale; say what input size makes it hurt. Examples are pseudocode.

## Data access

- [ ] No query or remote call inside a loop (N+1). Batch, join, or prefetch.
- [ ] Queries filter and sort on indexed columns; new filters come with an index or a reason.
- [ ] Only the needed columns and rows are fetched; lists are paginated or bounded.
- [ ] Writes in a loop are batched or wrapped in one transaction.

```txt
Bad:  for order in orders: order.customer = db.get_customer(order.customer_id)
Good: customers = db.get_customers(ids={o.customer_id for o in orders})
```

## Algorithms and memory

- [ ] No quadratic work on input that can grow (nested loops over the same list, repeated `list.contains`). Use a set or map.
- [ ] Large inputs are streamed, not loaded whole into memory.
- [ ] Expensive values are computed once, not per iteration or per request.

```txt
Bad:  for a in items: if a.id in [b.id for b in others]: ...
Good: other_ids = {b.id for b in others}; for a in items: if a.id in other_ids: ...
```

## Resources and concurrency

- [ ] Connections, files and handles are closed (or pooled) on every path, including errors.
- [ ] No blocking calls on an event loop or request thread where the stack is async.
- [ ] Independent remote calls run concurrently where the project already does so.
- [ ] Every loop, retry and queue consumer has a bound.

## Caching

- [ ] A cache has a clear key, expiry and invalidation on write.
- [ ] Cached data can't leak between users or tenants.
- [ ] A burst of misses on the same key can't stampede the backend.

## Payloads and front end (when the change touches them)

- [ ] Responses return only what the client uses; large lists are paginated.
- [ ] New front-end dependencies and assets are sized; images are compressed and lazy-loaded.
- [ ] No unnecessary re-renders or layout thrash in hot UI paths.

## Measuring

When a finding depends on scale, suggest how to measure it with the project's tools: a query plan (`EXPLAIN`), a benchmark or profiler run, or a load test against `commands.run`.

## Severity guide

- Critical: unbounded work or memory on a user-facing path.
- Required: N+1 or quadratic behaviour on realistic data; resource leak.
- Optional: missing index or cache where load is low today.
- Nit: micro-optimisations.
