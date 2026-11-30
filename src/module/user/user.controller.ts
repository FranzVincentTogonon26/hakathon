import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard, Roles } from '@thallesp/nestjs-better-auth';
import { z } from 'zod';
import { UserService } from './user.service.js';

const IdSchema = z.string().min(1);

@Controller('user')
@UseGuards(AuthGuard)
export class UserController {
  constructor(private readonly users: UserService) {}

  // Declared before :id so /user/all is not captured as an id.
  @Get('all')
  @Roles(['ADMIN'])
  findAll() {
    return this.users.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: IdSchema }) id: string) {
    return this.users.findById(id);
  }
}