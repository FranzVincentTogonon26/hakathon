import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  Roles,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import { z } from 'zod';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { CreateHackathonDto } from './dto/create-hackathon.dto.js';
import { UpdateHackathonDto } from './dto/update-hackathon.dto.js';
import { HackathonService } from './hackathon.service.js';

const IdSchema = z.string().min(1);

@Controller('hackathon')
@UseGuards(AuthGuard)
export class HackathonController {
  constructor(private readonly hackathons: HackathonService) {}

  @Post()
  @Roles(['ADMIN'])
  @ResponseMessage('Hackathon created successfully')
  create(
    @Body() dto: CreateHackathonDto,
    @Session() session: UserSession,
  ) {
    return this.hackathons.create(dto, session.user.id);
  }

  @Post(':id/join')
  @Roles(['PARTICIPANT'])
  @ResponseMessage('Joined hackathon successfully')
  join(
    @Param('id', { schema: IdSchema }) id: string,
    @Session() session: UserSession,
  ) {
    return this.hackathons.join(id, session.user.id);
  }

  @Get()
  findAll() {
    return this.hackathons.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: IdSchema }) id: string) {
    return this.hackathons.findOne(id);
  }

  @Patch(':id')
  @Roles(['ADMIN'])
  @ResponseMessage('Hackathon updated successfully')
  update(
    @Param('id', { schema: IdSchema }) id: string,
    @Body() dto: UpdateHackathonDto,
  ) {
    return this.hackathons.update(id, dto);
  }

  @Delete(':id')
  @Roles(['ADMIN'])
  @ResponseMessage('Hackathon deleted successfully')
  remove(@Param('id', { schema: IdSchema }) id: string) {
    return this.hackathons.remove(id);
  }
}