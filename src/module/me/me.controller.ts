import { Controller, Get } from '@nestjs/common';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

@Controller('me')
export class MeController {
  @Get()
  @ResponseMessage('Profile retrieved successfully')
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