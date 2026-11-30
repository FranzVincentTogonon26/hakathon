# Hakathon API

A NestJS backend for a hackathon platform. It handles email and password accounts, admin managed hackathons, participant sign ups, and request protection.

Built with NestJS 12, Express, Prisma 7 on PostgreSQL, Better Auth, Arcjet, and NestJS Observe. The project is ESM only (`"type": "module"`), so relative imports end in `.js`.

## Features

- Email and password auth with cookie sessions, powered by Better Auth
- Role based access with `PARTICIPANT` and `ADMIN`
- Hackathon CRUD, admin only for writes, readable by any signed in user
- Participant join flow with duplicate protection
- Global response envelope `{ statusCode, message, data }`
- Validation with `class-validator` DTOs and Zod schemas
- Arcjet Shield plus rate limiting
- Health check with a database ping
- Prisma migrations and a generated typed client
- Vitest unit tests

## Tech stack

| Area | Choice |
|---|---|
| Runtime | Node.js 22 or newer (developed on Node 24) |
| Framework | NestJS 12 with the Express adapter |
| Language | TypeScript, ESM |
| Database | PostgreSQL (Prisma Postgres) |
| ORM | Prisma 7 with `@prisma/adapter-pg` |
| Auth | Better Auth 1.7 with `@thallesp/nestjs-better-auth` |
| Validation | `class-validator` and Zod (Standard Schema) |
| Security | Arcjet (`@arcjet/nest`) |
| Observability | NestJS Observe |
| Tests | Vitest |
| Lint and format | oxlint, Prettier |

## Project structure

```
src/
  main.ts                     bootstrap, CORS, global pipes, response interceptor
  app.module.ts               root module wiring
  common/
    decorators/               @ResponseMessage
    interceptors/             global response envelope
    validation/               flatten class-validator errors
  lib/
    auth/auth.ts              Better Auth instance factory
    database/                 global Prisma module and service
  module/
    me/                       GET /me
    user/                     admin user listing and user lookup
    hackathon/                hackathon CRUD, DTOs, join flow
    health/                   GET /health
prisma/
  schema.prisma               auth tables, hackathon tables
  migrations/                 applied migrations
  auth.config.ts              CLI only config used to generate the auth schema
```

## Getting started

### 1. Install

```bash
npm install
```

`postinstall` runs `prisma generate`, so the client under `src/generated/prisma` exists after install.

### 2. Configure the environment

Create a `.env` file in the project root. It is gitignored. Use these keys:

```dotenv
# Database
DATABASE_URL="postgres://user:password@host:5432/postgres?sslmode=require"

# Better Auth
BETTER_AUTH_SECRET="<openssl rand -base64 32>"
BETTER_AUTH_URL="http://localhost:3000"
FRONTEND_ORIGIN="http://localhost:5173"

# Arcjet
ARCJET_KEY="ajkey_..."
ARCJET_ENV="development"

# NestJS Observe
OBSERVE_APP_KEY="..."
OBSERVE_APP_SECRET="..."

# Optional
PORT=3000
```

### 3. Apply migrations

```bash
npm run db:migrate
```

To name a new migration:

```bash
npm run db:migrate -- --name add_something
```

### 4. Run

```bash
npm run start:dev
```

The API listens on `http://localhost:3000` by default.

## Environment variables

| Variable | Required | Used for |
|---|---|---|
| `DATABASE_URL` | yes | Prisma connection string |
| `BETTER_AUTH_SECRET` | yes | Session signing. The app refuses to start without it |
| `BETTER_AUTH_URL` | yes | Better Auth base URL |
| `FRONTEND_ORIGIN` | recommended | Trusted origin for Better Auth and CORS |
| `ARCJET_KEY` | yes | Arcjet SDK key |
| `ARCJET_ENV` | no | `development` enables the local IP fallback |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET` | no | NestJS Observe telemetry |
| `PORT` | no | HTTP port, defaults to `3000` |
| `NODE_ENV` | no | `production` enables secure cookies and the CSRF origin check |

`ARCJET_MODE` is not read by Arcjet. The rule modes (`LIVE` or `DRY_RUN`) are set in `src/app.module.ts`.

CORS allows `FRONTEND_ORIGIN`, `http://localhost:5173`, and `http://localhost:3001`, with credentials enabled.

## Scripts

| Script | Description |
|---|---|
| `npm run start` | start once, loading `.env` |
| `npm run start:dev` | start in watch mode |
| `npm run start:debug` | start in watch mode with the debugger |
| `npm run build` | compile to `dist` |
| `npm run start:prod` | run the compiled build (`node dist/main`) |
| `npm run lint` | oxlint with type information |
| `npm run format` | Prettier |
| `npm test` | Vitest unit tests |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:cov` | coverage |
| `npm run db:format` | format `prisma/schema.prisma` |
| `npm run db:migrate` | create and apply a migration |
| `npm run db:generate` | regenerate the Prisma client |
| `npm run db:studio` | open Prisma Studio |
| `npm run db:reset` | reset the database |

## API

### Conventions

Responses from Nest controllers are wrapped:

```json
{
  "statusCode": 200,
  "message": "Success",
  "data": {}
}
```

Use `@ResponseMessage('...')` on a handler or controller to change the message. Without it the message is `Success`.

Errors are not wrapped. They use the standard Nest shape:

```json
{ "message": "Hackathon not found", "error": "Not Found", "statusCode": 404 }
```

Validation errors return an array of `{ property, message }` inside `message`:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": [
    { "property": "name", "message": "name must be longer than or equal to 3 characters" }
  ]
}
```

Better Auth routes under `/api/auth` are mounted as middleware and keep Better Auth's own response shape. They are not wrapped.

### Authentication

Better Auth provides these routes:

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/sign-up/email` | create an account, signs in immediately |
| POST | `/api/auth/sign-in/email` | create a session |
| POST | `/api/auth/sign-out` | revoke the current session |
| GET | `/api/auth/get-session` | read the current session |
| GET | `/api/auth/ok` | auth handler liveness |

Sign up body:

```json
{ "name": "Franz", "email": "franz@example.com", "password": "12345678" }
```

Passwords are 8 to 256 characters. A duplicate email returns one generic error, `Unable to create an account with those details.`, so the API does not reveal which emails exist.

Sessions last 7 days and refresh once a day on use. The cookie is `httpOnly`, `sameSite: lax`, and `secure` in production.

### Application routes

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | session | sample hello route |
| GET | `/me` | session | current user profile |
| GET | `/user/all` | `ADMIN` | all users, newest first |
| GET | `/user/:id` | session | one user, `404` if missing |
| GET | `/health` | public | health check with database ping |
| POST | `/hackathon` | `ADMIN` | create a hackathon |
| GET | `/hackathon` | session | list hackathons with author and participant count |
| GET | `/hackathon/:id` | session | one hackathon with participants |
| PATCH | `/hackathon/:id` | `ADMIN` | partial update |
| DELETE | `/hackathon/:id` | `ADMIN` | delete |
| POST | `/hackathon/:id/join` | `PARTICIPANT` | join an open hackathon |

All controller routes require a session by default. Only `/health` is public. Auth routes are handled by Better Auth before the guard.

### Hackathon payload

`POST /hackathon` and `PATCH /hackathon/:id` accept:

| Field | Rules |
|---|---|
| `name` | required, at least 3 characters |
| `description` | optional, 10 to 1000 characters |
| `startsAt` | required, ISO date string, must be in the future |
| `endsAt` | required, ISO date string, must be in the future |
| `isActive` | optional boolean, defaults to `true` |

```json
{
  "name": "AI Innovation Sprint",
  "description": "Build production ready AI applications in 48 hours.",
  "startsAt": "2027-07-10T09:00:00.000Z",
  "endsAt": "2027-07-12T18:00:00.000Z",
  "isActive": true
}
```

`PATCH` accepts any subset. Date strings are transformed with `@Type(() => Date)`.

### Join rules

`POST /hackathon/:id/join` requires a `PARTICIPANT` session. The service checks:

1. The hackathon exists, else `404 Hackathon not found`
2. `isActive` is true, else `400 Hackathon is not active`
3. `endDate` has not passed, else `400 Hackathon has already ended`
4. The user has not joined, else `400 You have already joined this hackathon`

The `(hackathonId, userId)` unique constraint is the final guard against concurrent duplicate joins.

## Roles

Every new user gets `role = "PARTICIPANT"`. There is no endpoint to change roles. Promote an admin directly in the database:

```sh
psql "$DATABASE_URL" -c 'UPDATE "user" SET role = '\''ADMIN'\'' WHERE email = '\''someone@example.com'\'';'
```

Role values are case sensitive. `@Roles(['ADMIN'])` matches exactly `ADMIN`.

## Data model

Prisma models, mapped to snake case tables:

- `user`: id, name, email (unique), emailVerified, image, role, timestamps
- `session`: token (unique), expiresAt, ipAddress, userAgent, userId
- `account`: providerId, accountId, password hash, OAuth fields, userId
- `verification`: identifier, value, expiresAt
- `hackathon`: id (uuid), name, description, startDate, endDate, isActive, authorId
- `hackathon_participant`: id (uuid), hackathonId, userId, joinedAt, unique on `(hackathonId, userId)`

Session and account rows cascade when a user is deleted. Hackathons cascade from their author, and participants cascade from both the hackathon and the user.

## Security

- Arcjet Shield runs on every request, plus a fixed window of 10 requests per 60 seconds per IP. Both rules are `LIVE` in `src/app.module.ts`.
- Better Auth rate limits sign in to 5 and sign up to 3 per 60 seconds.
- CSRF and origin checks are enforced in production. They are skipped in development so API tools like Postman work without an `Origin` header.
- Password hashes use scrypt and live only in `account.password`.
- Secrets are read from `.env` and never committed.

## Testing

```bash
npm test
```

Vitest covers the auth config, response interceptor, validation error flattening, hackathon DTO rules, and the hackathon service, including the join branches. There is no end to end suite yet.

## Notes and caveats

- `@arcjet/nest` declares a peer range of `@nestjs/common` 10 or 11, while this project runs Nest 12. `.npmrc` sets `legacy-peer-deps=true` so installs succeed. Remove it once Arcjet widens the range.
- `npx auth@latest generate` overwrites `prisma/schema.prisma`. The `Hackathon` models and the extra `User` relations are not generated by Better Auth, so re-running it will drop them. Reapply them, or move custom models into a separate schema file.
- Do not run `npm run build` while `start:dev` is watching. The build deletes `dist` under the running child. If port 3000 is busy, check `lsof -nP -iTCP:3000 -sTCP:LISTEN`.
- `start`, `start:dev`, and `start:debug` load `.env`. `start:prod` expects environment variables from the platform.

## Links

- [NestJS](https://docs.nestjs.com)
- [Prisma](https://www.prisma.io/docs)
- [Better Auth](https://www.better-auth.com/docs)
- [Arcjet](https://docs.arcjet.com)
- [NestJS Observe](https://observe.nestjs.com)