import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ArcjetGuard,
  ArcjetModule,
  fixedWindow,
  shield,
} from '@arcjet/nest';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';


export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'hakathon',
    }),
    ArcjetModule.forRoot({
      isGlobal: true,
      key: process.env.ARCJET_KEY!,
      // Globally applied rules. Started in DRY_RUN so requests are evaluated and
      // logged without being blocked. Flip to 'LIVE' to enforce. See
      // https://docs.arcjet.com/sdk/nest for the full rule set.
      rules: [
        // Shield: WAF against SQL injection, XSS, path traversal, etc.
        shield({ mode: 'LIVE' }),
        // Rate limiting: 100 requests per 60s per client IP.
        fixedWindow({
          mode: 'LIVE',
          window: '60s',
          max: 10,
        }),
      ],
    }),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Applies the Arcjet rules above to every route. Use @UseGuards(ArcjetGuard)
    // on individual controllers instead if only some routes need protection.
    { provide: APP_GUARD, useClass: ArcjetGuard },
  ],
})
export class AppModule {}
