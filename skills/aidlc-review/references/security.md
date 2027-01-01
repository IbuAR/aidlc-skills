# Security checklist

Apply the sections that fit the change; apply all of it to `risk.high` paths. Start by asking: what can an attacker send here, and what can they reach if it goes wrong? Examples are pseudocode.

## Input

- [ ] Every input from outside the process (request, file, queue message, env, CLI arg, LLM output) is validated: type, length, range, format, allowed values.
- [ ] Validation is an allow-list, on the server side.
- [ ] File paths built from input are normalised and checked to stay inside the intended directory.

```txt
Bad:  open(UPLOAD_DIR + "/" + request.filename)
Good: path = resolve(UPLOAD_DIR, request.filename); assert path.is_inside(UPLOAD_DIR)
```

## Injection

- [ ] Database queries are parameterised; no string-built SQL or query filters.
- [ ] No shell commands built from input; if one is unavoidable, arguments are passed as a list, never through a shell.
- [ ] Output into HTML, templates, logs or headers is escaped for that context.

```txt
Bad:  db.query("SELECT * FROM users WHERE email = '" + email + "'")
Good: db.query("SELECT * FROM users WHERE email = ?", [email])
```

## Authentication and sessions

- [ ] Passwords are hashed with a slow, salted algorithm (argon2, bcrypt, scrypt).
- [ ] Tokens are random from a secure source, single-purpose, expiring, and compared in constant time.
- [ ] Sessions are invalidated on logout and on password change.
- [ ] Login, reset and other enumeration-prone endpoints respond the same whether or not the account exists, and are rate-limited.

```txt
Bad:  if token == stored_token: ...
Good: if constant_time_equals(token, stored_token) and not expired(stored_token): ...
```

## Authorization

- [ ] Every operation checks that this caller may act on this resource, not just that they're logged in.
- [ ] IDs from the client are never trusted to imply ownership.
- [ ] Admin and internal routes are protected by default.

```txt
Bad:  invoice = db.get_invoice(request.params.id); return invoice
Good: invoice = db.get_invoice(request.params.id, owner=current_user.id) or 404
```

## Secrets and data exposure

- [ ] No secrets in code, config committed to git, logs, error messages, or URLs.
- [ ] Responses and logs exclude sensitive fields (password hashes, tokens, personal data not needed).
- [ ] Errors shown to users are generic; details go to logs.
- [ ] Sensitive data is encrypted in transit; at rest where the project requires it.

## Dependencies and supply chain

- [ ] New or upgraded packages have no known advisories (run the ecosystem's audit tool if available).
- [ ] Packages come from the expected registry, with the expected name (no typosquats); install scripts are expected.

## Web specifics (when relevant)

- [ ] CORS allows only known origins; credentials aren't sent cross-origin by default.
- [ ] State-changing requests are protected against CSRF.
- [ ] Security headers the project uses are kept (CSP, HSTS, frame options).

## LLM features (when relevant)

- [ ] Model output is treated as untrusted input: validated before it's executed, rendered or used in a query.
- [ ] Prompts don't contain secrets; tool permissions given to the model are minimal.

## Severity guide

- Critical: injection, missing authorization, secret exposure, auth bypass.
- Required: missing validation or rate limit on an exposed path, weak token handling.
- Optional: defence in depth on an internal path.
- Nit: hardening with no realistic attack.
