import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAuth } from './auth.js';

describe('createAuth', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('refuses to build without BETTER_AUTH_SECRET', () => {
    vi.stubEnv('BETTER_AUTH_SECRET', '');

    expect(() => createAuth({} as never)).toThrow(/BETTER_AUTH_SECRET/);
  });
});