import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ArcjetGuard,
  ArcjetModule,
  fixedWindow,
  shield,
} from '@arcjet/nest';
import { createObserveModule } from '@nestjs/observe';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { createAuth } from './lib/auth/auth.js';
import { PrismaModule } from './lib/database/prisma.module.js';
import { PrismaService } from './lib/database/prisma.service.js';
import { HealthModule } from './module/health/health.module.js';
import { MeModule } from './module/me/me.module.js';
import { UserModule } from './module/user/user.module.js';
import { HackathonModule } from './module/hackathon/hackathon.module.js';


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
    // Infrastructure modules: global, imported once. PrismaService is injectable
    // anywhere without importing PrismaModule again.
    PrismaModule,
    // Better Auth mounts /api/auth/* and adds a global session guard.
    // Built with the injected PrismaService so auth uses the same pool.
    AuthModule.forRootAsync({
      isGlobal: true,
      imports: [PrismaModule],
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({ auth: createAuth(prisma) }),
    }),
    MeModule,
    UserModule,
    HealthModule,
    ArcjetModule.forRoot({
      isGlobal: true,
      key: process.env.ARCJET_KEY!,
      // Globally applied rules. Currently LIVE: requests that trip them are
      // blocked. Switch the modes to DRY_RUN to observe without enforcing.
      // See https://docs.arcjet.com/sdk/nest for the full rule set.
      rules: [
        // Shield: WAF against SQL injection, XSS, path traversal, etc.
        shield({ mode: 'LIVE' }),
        // Rate limiting: 10 requests per 60s per client IP.
        fixedWindow({
          mode: 'LIVE',
          window: '60s',
          max: 10,
        }),
      ],
    }),
    HackathonModule,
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
