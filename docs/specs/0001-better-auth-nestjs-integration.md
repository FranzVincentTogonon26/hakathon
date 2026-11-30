# 0001. Adopt Better Auth for email and password authentication

**Date**: 2026-11-30
**Status**: In Progress

## Summary

This decision gives the API real user accounts. People can sign up with a name, email, and password, sign in, stay signed in for seven days, and sign out. Better Auth, a library you host, provides the flows and stores its four tables in the existing Postgres database through Prisma. Sessions travel in an httpOnly cookie, the auth routes live under `/api/auth`, and every other route needs a session except the auth routes and a health check.

## Context

The API has no identity model. The current `/users` endpoints exist only to prove the Prisma wiring, with a placeholder `User` model and no auth. Any feature that needs to know who is calling has nothing to build on.

The forces are set by the existing stack. The app is NestJS 12 with the Express adapter, ESM only, on a Prisma 7 client against Prisma Postgres. Zod validation runs through a global pipe, an Arcjet guard runs globally in dry run, and Observe already wraps the service. The browser client runs on a different origin, so cookies must survive a cross origin request. The team is small, there is no email provider, and there is no Redis.

Without a decision, every later feature either blocks on identity or grows a hand written auth. Hand written auth is the failure mode to avoid: session fixation, weak password storage, and CSRF each become a breach.

## Requirements

**User stories**:

- As a new visitor, I want to create an account with my name, email, and password so that I can use the API.
- As a returning user, I want to sign in and stay signed in so that I do not repeat it on every request.
- As a signed in user, I want to read my own profile so that I can confirm who I am.
- As a signed in user, I want to sign out so that my session stops working.
- As an operator, I want a public health check so that I can tell the service is up without a session.

**Acceptance criteria** (the contract, each independently checkable):

- **AC-1**: Sign up with a name, email, and password creates one user row and one session, sets a session cookie, and returns the created user.
- **AC-2**: Sign up with an email that already exists returns the same generic error as any other sign up failure, and creates no second user.
- **AC-3**: A password shorter than 8 characters is rejected with a 400 before any user row is written.
- **AC-4**: Sign in with valid credentials sets a session cookie. Invalid credentials return a generic error and create no session.
- **AC-5**: `GET /me` with a valid session returns `id`, `name`, `email`, `emailVerified`, and `createdAt`, and nothing else from the auth tables.
- **AC-6**: Any route that is not public returns 401 without a valid session.
- **AC-7**: The auth routes and `GET /health` work without a session.
- **AC-8**: Sign out makes the session cookie unusable and invalidates the session row.
- **AC-9**: A session lasts 7 days, and its expiry moves forward on use with a refresh age of 24 hours.
- **AC-10**: The migration creates the `user`, `session`, `account`, and `verification` tables. Deleting a user removes that user's session and account rows.
- **AC-11**: Startup fails with a clear message when `BETTER_AUTH_SECRET` is missing.
- **AC-12**: JSON request bodies still parse on non auth routes after the built in body parser is disabled.

## Options considered

### Option 1: Better Auth with the Nest integration library

Use Better Auth as the auth engine and `@thallesp/nestjs-better-auth` to mount its routes, add the global session guard, and expose the `Session` decorator.

**Pros**:
- Least code. The library owns the route mounting and the guard.
- Matches the official NestJS integration guide, so the docs and the code line up.

**Cons**:
- The library is community maintained, with a small bus factor and a peer range that may lag Nest 12.
- It disables the built in body parser globally, which needs verification for the other JSON routes.
- Its guard is global by default, so every route flips to protected and public routes must be marked.

### Option 2: Better Auth wired by hand in a Nest module

Keep Better Auth as the engine, mount its handler on a wildcard route in a controller, and write the session guard yourself against `auth.api.getSession`.

**Pros**:
- Full control over the guard order, the body parser, and error mapping.
- No third party Nest package.

**Cons**:
- More code to write and maintain, all of it security sensitive.
- You own the upgrade path when Better Auth changes its handler contract.

### Option 3: A hosted auth provider

Use a hosted service such as Clerk, Auth0, or Supabase Auth, and verify its tokens in Nest.

**Pros**:
- The provider owns hashing, session rotation, and the security surface.
- Strong dashboards and account recovery out of the box.

**Cons**:
- A new vendor, a new bill, and user identity leaves your database.
- Adds a network dependency on every authenticated request unless you cache tokens.
- Duplicates the user data you already keep in Postgres.

## Decision

**Chosen option**: Option 1: Better Auth with the Nest integration library.

Adopt Better Auth as the auth engine, use `@thallesp/nestjs-better-auth` for the Nest wiring, and keep the auth tables in the same Prisma managed Postgres database.

**Implementation skills**: `better-auth-best-practices` (`better-auth/skills`, `.agents/skills/better-auth-best-practices/`) · `better-auth-security-best-practices` (`better-auth/skills`, `.agents/skills/better-auth-security-best-practices/`) · `email-and-password-best-practices` (`better-auth/skills`, `.agents/skills/email-and-password-best-practices/`)

## Rationale

The project already runs Prisma against Prisma Postgres, so an auth library that can write through the existing Prisma client keeps one schema, one connection pool, and one migration story (basis: the installed Prisma setup and the `better-auth-best-practices` skill's Prisma adapter guidance). A hosted provider would mean a second source of user identity and a vendor bill for a hackathon sized team.

The Nest integration library wins over hand wiring because the security sensitive parts, route mounting and the session guard, come tested, and the official NestJS guide points at it (basis: the Better Auth NestJS integration guide). The cost is honest: it is community maintained, and it turns off the body parser, so this spec treats peer support and body parsing as risks with named verification steps rather than assumptions.

Better Auth over a hand rolled system is not a close call. Password hashing, session rotation, CSRF, and enumeration resistance are each a place to get hurt (basis: the Better Auth security skill's checklist, and the known failure pattern of reinventing auth). Better Auth also refuses placeholder secrets in production and enforces per endpoint rate limits, which the project would otherwise have to build.

## Feature design

**Data model sketch**:

| Table | Key fields | Rules |
|---|---|---|
| `user` | id, name, email, emailVerified, image, createdAt, updatedAt | email unique, name required, image nullable and unused |
| `session` | id, token, expiresAt, ipAddress, userAgent, userId, timestamps | token unique, userId foreign key with cascade delete |
| `account` | id, accountId, providerId, userId, password, OAuth fields, timestamps | userId foreign key with cascade delete, password holds the hash |
| `verification` | id, identifier, value, expiresAt, timestamps | unused until email flows arrive |

Prisma model names stay `User`, `Session`, `Account`, and `Verification`, mapped to the lowercase table names above. Ids are generated by Better Auth. The existing placeholder `User` table is empty, so the migration replaces it with no data step.

**State transitions**:

- Session: `none` → `active` on sign up or sign in → `refreshed` when used after the 24 hour refresh age → `expired` after 7 days, or `revoked` on sign out.
- User: `active` → `deleted`, which cascades to `session` and `account`.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/auth/sign-up/email` | POST | name, email, password | user, session cookie | public | 400 invalid, generic error on duplicate email |
| `/api/auth/sign-in/email` | POST | email, password | user, session cookie | public | 401 generic credentials error |
| `/api/auth/sign-out` | POST | none | cleared cookie | session | 401 without a session |
| `/api/auth/get-session` | GET | none | session or null | optional | none in normal use |
| `/api/auth/ok` | GET | none | `{ status: "ok" }` | public | none |
| `/me` | GET | none | id, name, email, emailVerified, createdAt | session | 401 without a session |
| `/health` | GET | none | health report | public | 503 when the database check fails |

**Value sourcing**:

| Action | Value produced or displayed | Source |
|---|---|---|
| Sign up | name, email, password | request body, validated by Better Auth |
| Sign up | password hash | `account.password`, written by Better Auth with scrypt |
| Sign up | session cookie | `session` row and cookie, created by Better Auth |
| Sign in | session cookie | `session` row and cookie, created by Better Auth |
| `GET /me` | id, name, email, emailVerified, createdAt | `user` row reached through the session, mapped in the controller |
| `GET /me` | 401 | absence of a valid session, decided by the auth guard |
| Sign out | cleared cookie | Better Auth deletes the `session` row and clears the cookie |
| `GET /health` | health status | Terminus check, including a database ping |
| Any protected route | current user | auth guard session lookup, from the cookie cache or the database |

**Key invariants**:

- `user.email` is unique.
- A password hash exists only in `account.password`, never on `user`.
- Every `session` and `account` row points at an existing user, and user deletes cascade.
- A request without a valid session never reaches a protected handler.
- `BETTER_AUTH_SECRET` is at least 32 characters and is never committed.

**Security model**:

- No roles. Every signed in user has the same rights.
- A user may read only their own profile.
- Sign up, sign in, and sign out are the only public writes, and they are rate limited and origin checked.
- Cookies are httpOnly, sameSite lax, and secure in production.
- CSRF and origin checks stay enabled.
- The only personal data is name and email. No regulated scope applies.
- Password hashes use scrypt, the Better Auth default.

**Configuration required**:

- `BETTER_AUTH_SECRET`: the signing and encryption secret, 32 or more characters, generated with `openssl rand -base64 32`.
- `BETTER_AUTH_URL`: the API base URL, `http://localhost:3000` in development and the real origin in production.
- `FRONTEND_ORIGIN`: the browser client origin trusted in production.
- `DATABASE_URL`: already present.

**Critical test scenarios**:

- Happy path: sign up, then call `GET /me` with the returned cookie, verifies **AC-1**, **AC-5**.
- Failure case: a second sign up with the same email returns the same generic error, verifies **AC-2**.
- Failure case: a 7 character password is rejected with 400 and no user row exists, verifies **AC-3**.
- Auth check: `GET /me` without a cookie returns 401, verifies **AC-6**.
- Config check: boot without `BETTER_AUTH_SECRET` fails with a clear message, verifies **AC-11**.
- Body parsing: a JSON POST on a non auth route still parses after `bodyParser: false`, verifies **AC-12**.

## Build plan

Ordered as end to end slices, since no build approach is recorded in `AGENTS.md` (assumption noted in Follow-up). The data model is one target, so its migration lands as a single task.

1. Add `better-auth` and `@thallesp/nestjs-better-auth`, and confirm the peer range resolves against Nest 12, satisfies **AC-11**.
2. Replace the placeholder `User` model with the four Better Auth models using `npx auth@latest generate`, then run `prisma migrate dev --name better-auth`, satisfies **AC-10**.
3. Create `src/lib/auth/auth.ts` with the Prisma adapter, secret, base URL, trusted origins, email and password rules, 7 day session with a 24 hour refresh, cookie cache, rate limits, and secure cookies, satisfies **AC-9**, **AC-11**.
4. Add `AuthModule.forRoot` in `AppModule`, set `bodyParser: false` in `main.ts`, and enable CORS with credentials for the trusted origins, satisfies **AC-1**, **AC-7**, **AC-12**.
5. Register the Arcjet guard before the auth guard so attack traffic is shed first, satisfies **AC-6**.
6. Replace the sample `/users` controller with `GET /me` that returns the mapped user, and mark the auth routes and health check public, satisfies **AC-5**, **AC-6**, **AC-7**.
7. Add `GET /health` through `@nestjs/terminus`, including a database ping, satisfies **AC-7**.
8. Add focused tests for a duplicate sign up, a short password, a missing session, the `/me` shape, and JSON parsing on a non auth route, satisfies **AC-2**, **AC-3**, **AC-5**, **AC-6**, **AC-12**.
9. Verify against the real database and Observe: sign up, sign in, refresh, sign out, satisfies **AC-1**, **AC-4**, **AC-8**, **AC-9**.

## Consequences

**Positive**:
- Correct auth primitives on day one: scrypt hashing, httpOnly cookies, CSRF and origin checks, and per endpoint rate limits.
- One user table in the existing database, with no new infrastructure to run.
- The cookie cache removes a database read on most requests.
- A public health check that includes the database.

**Negative / tradeoffs**:
- The Nest integration library is community maintained, so an upgrade or an abandonment is a real risk.
- Disabling the body parser globally changes how every route reads its body, and needs a regression test.
- The global auth guard protects every route by default, so a forgotten `AllowAnonymous` turns a public route private.
- No email flows means no recovery path if a user loses their password.
- The cookie cache trusts a signed cookie for up to 5 minutes, so a revoked session can stay usable until the cache expires.

**Neutral**:
- New environment variables must be set in every environment.
- The `User` table is replaced, which is safe only because it is empty.
- Arcjet stays in dry run, so the auth rate limiting is Better Auth's, not Arcjet's.
- Observe captures auth calls through its normal tracing.

## Follow-up

- [ ] Add the three Better Auth skills to `AGENTS.md` `## Agent skills`, and note the auth conventions in a nested auth area doc, owned by `/sync`.
- [ ] Connect the Better Auth MCP in your own tool config. It serves version matched docs and the installed skill uses it when present.
- [ ] Confirm `@thallesp/nestjs-better-auth` supports Nest 12 on its peer range. The project `.npmrc` already sets `legacy-peer-deps`.
- [ ] Record a project build approach in `AGENTS.md` so later specs do not assume one.
- [ ] Design email verification and password reset in a later spec, once an email provider is chosen.
- [ ] Consider a roles spec before any admin feature.
- [ ] Enroll this feature in `docs/scope/` if you want `/develop` to track it as a scope row.

## References

**Project sources**:
- `AGENTS.md`, the NestJS conventions and the infrastructure module pattern.
- `prisma/schema.prisma`, the current placeholder model this replaces.
- The installed `better-auth-best-practices`, `better-auth-security-best-practices`, and `email-and-password-best-practices` skills.

**Practices & standards**:
- Generic error responses to prevent account enumeration.
- httpOnly session cookies with `sameSite: lax` and secure cookies in production.
- Cascade deletes for rows that hold credentials.
- Rate limiting on every auth endpoint.
- Password hashes stored only in the credential row, never on the user.

**Links** (web verified only):
- Better Auth NestJS integration: https://better-auth.com/docs/integrations/nestjs.md
- NestJS validation, schema based: https://docs.nestjs.com/application/validation.md