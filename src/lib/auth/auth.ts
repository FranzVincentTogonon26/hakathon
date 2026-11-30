import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { PrismaClient } from '../../generated/prisma/client.js';

/**
 * Builds the Better Auth instance against the shared Prisma client.
 *
 * Kept as a factory so Nest can inject PrismaService (one connection pool)
 * instead of this module creating its own client.
 */
export function createAuth(prisma: PrismaClient) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      'BETTER_AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and add it to .env.',
    );
  }

  const trustedOrigins = [
    process.env.FRONTEND_ORIGIN,
    'http://localhost:5173',
    'http://localhost:3001',
  ].filter((origin): origin is string => Boolean(origin));

  return betterAuth({
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    secret,
    baseURL: process.env.BETTER_AUTH_URL,
    trustedOrigins,
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: true,
          defaultValue: 'PARTICIPANT',
          // Clients cannot set their own role on sign up.
          input: false,
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 256,
    },
    session: {
      // Seven days, refreshed once a day on use.
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
        strategy: 'compact',
      },
    },
    rateLimit: {
      enabled: true,
      storage: 'memory',
      customRules: {
        '/api/auth/sign-in/email': { window: 60, max: 5 },
        '/api/auth/sign-up/email': { window: 60, max: 3 },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Better Auth's default duplicate message says the account exists.
        // Return one generic error instead, to prevent account enumeration,
        // while still signing new users in immediately.
        if (ctx.path !== '/sign-up/email') return;
        const email = (ctx.body as { email?: string } | undefined)?.email;
        if (!email) return;
        const existing = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });
        if (existing) {
          throw new APIError('BAD_REQUEST', {
            message: 'Unable to create an account with those details.',
          });
        }
      }),
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === 'production',
      // API tools like Postman do not send an Origin header, which trips the
      // CSRF origin check once a session cookie exists. Keep the check on in
      // production, skip it in development so local testing works.
      disableCSRFCheck: process.env.NODE_ENV !== 'production',
      defaultCookieAttributes: {
        sameSite: 'lax',
      },
    },
  });
}