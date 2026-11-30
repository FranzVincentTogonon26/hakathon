import { Controller, Get } from '@nestjs/common';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';

@Controller('me')
export class MeController {
  @Get()
  getMe(@Session() session: UserSession) {
    // Only the fields the API contract exposes, never the raw auth row.
    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
      role: session.user.role,
      createdAt: session.user.createdAt,
    };
  }
}