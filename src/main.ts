import {
  BadRequestException,
  StandardSchemaValidationPipe,
  ValidationPipe,
} from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { flattenValidationErrors } from './common/validation/flatten-validation-errors.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
    // Better Auth reads the raw request body, so the built in parser is off.
    // The auth module re-adds JSON and urlencoded parsing for other routes.
    bodyParser: false,
  });

  // The browser client runs on a different origin. Cookies need credentials,
  // and every origin must also be in Better Auth's trustedOrigins.
  const corsOrigins = [
    process.env.FRONTEND_ORIGIN,
    'http://localhost:5173',
    'http://localhost:3001',
  ].filter((origin): origin is string => Boolean(origin));
  app.enableCors({ origin: corsOrigins, credentials: true });

  // class-validator DTOs: strip unknown fields, transform to class instances,
  // and return a flat array of { property, message } inside the 400 response.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException(flattenValidationErrors(errors)),
    }),
    // Also validates parameters that declare a Standard Schema (Zod).
    // The two pipes are independent: each only touches the params it owns.
    new StandardSchemaValidationPipe(),
  );

  // Wraps every controller response as { statusCode, message, data }.
  app.useGlobalInterceptors(new ResponseInterceptor(app.get(Reflector)));

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
