import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard, Roles } from '@thallesp/nestjs-better-auth';
import { z } from 'zod';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { UserService } from './user.service.js';

const IdSchema = z.string().min(1);

@Controller('user')
@UseGuards(AuthGuard)
export class UserController {
  constructor(private readonly users: UserService) {}

  // Declared before :id so /user/all is not captured as an id.
  @Get('all')
  @Roles(['ADMIN'])
  @ResponseMessage('Users retrieved successfully')
  findAll() {
    return this.users.findAll();
  }

  @Get(':id')
  @ResponseMessage('User retrieved successfully')
  findOne(@Param('id', { schema: IdSchema }) id: string) {
    return this.users.findById(id);
  }
}