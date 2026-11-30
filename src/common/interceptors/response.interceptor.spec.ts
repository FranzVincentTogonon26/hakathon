import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ResponseInterceptor } from './response.interceptor.js';

function createContext(statusCode = 200, message?: string) {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(message),
  };
  const context = {
    switchToHttp: () => ({ getResponse: () => ({ statusCode }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  };

  return {
    reflector,
    context,
    interceptor: new ResponseInterceptor(
      reflector as never,
    ),
    executionContext: context as never,
  };
}

describe('ResponseInterceptor', () => {
  it('wraps data with the default Success message', async () => {
    const { interceptor, executionContext } = createContext(200);

    const result = await firstValueFrom(
      interceptor.intercept(executionContext, { handle: () => of({ id: 'u1' }) }),
    );

    expect(result).toEqual({
      statusCode: 200,
      message: 'Success',
      data: { id: 'u1' },
    });
  });

  it('uses the @ResponseMessage value and the real status code', async () => {
    const { interceptor, executionContext } = createContext(201, 'User created');

    const result = await firstValueFrom(
      interceptor.intercept(executionContext, { handle: () => of({ id: 'u1' }) }),
    );

    expect(result).toEqual({
      statusCode: 201,
      message: 'User created',
      data: { id: 'u1' },
    });
  });
});