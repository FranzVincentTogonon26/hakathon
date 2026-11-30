# Scope: Hakcathon API

A NestJS API for the hackathon app, with user accounts, Postgres storage through Prisma, and request protection through Arcjet.

**Build approach:** Tracer Bullet (thin vertical slices through the database, API, and guard layers).
**Workflow:** Beta (`/check verify` after develop, then `/test`).

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Email and password auth | Foundation | in-progress |

## Foundations

### 1. Email and password auth · in-progress

Sign up, sign in, sign out, and a seven day session, so every later feature can know who is calling.

**Done when:** a user can sign up, sign in, read their own profile, and sign out; a request without a session gets 401; the four auth tables exist and deleting a user cascades.

- [x] Design it (spec): `/architect email and password auth`
- [x] Build it: `/develop email and password auth`
   - [x] Dependencies, Better Auth config, AuthModule, body parser and CORS (AC-9, AC-11, AC-12)
   - [x] Prisma schema and migration for the four auth tables (AC-10)
   - [x] `GET /me`, public auth routes, health check (AC-1, AC-5, AC-6, AC-7)
   - [ ] Confirm guard order and add focused tests (AC-2, AC-3, AC-4, AC-8, AC-12)
- [ ] Verify it: `/check verify email and password auth`
- [ ] Test it: `/test email and password auth`

Spec [0001](../specs/0001-better-auth-nestjs-integration.md) · code in `src/lib/auth/`, `src/module/me/`, `src/module/health/`

## Deferred

Out of scope for the current build pass, kept so the plan stays honest.

- **Email verification and password reset**: needs an email provider · needs a decision
- **Roles and admin**: needs a decision
- **Auth audit table**: needs a decision

## Legend

**The decision box.** Every feature carries exactly one, the sub task whose label ends with `(spec)`. Every other box is an execution box and `/architect` never ticks one.

**Next step** is the first unticked box. **Atomic build tasks live in the spec's `## Build plan`**, never here; the scope carries only the milestone rollup.