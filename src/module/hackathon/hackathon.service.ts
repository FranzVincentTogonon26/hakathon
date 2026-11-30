import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../lib/database/prisma.service.js';
import type { CreateHackathonDto } from './dto/create-hackathon.dto.js';
import type { UpdateHackathonDto } from './dto/update-hackathon.dto.js';

const USER_SUMMARY = { id: true, name: true, email: true } as const;

@Injectable()
export class HackathonService {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateHackathonDto, authorId: string) {
    return this.prisma.hackathon.create({
      data: {
        name: input.name,
        description: input.description,
        startDate: input.startsAt,
        endDate: input.endsAt,
        isActive: input.isActive ?? true,
        authorId,
      },
    });
  }

  findAll() {
    return this.prisma.hackathon.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: USER_SUMMARY },
        _count: { select: { participants: true } },
      },
    });
  }

  async findOne(id: string) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id },
      include: {
        author: { select: USER_SUMMARY },
        participants: {
          include: { user: { select: USER_SUMMARY } },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon not found');
    }

    return hackathon;
  }

  async update(id: string, input: UpdateHackathonDto) {
    await this.ensureExists(id);

    return this.prisma.hackathon.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        startDate: input.startsAt,
        endDate: input.endsAt,
        isActive: input.isActive,
      },
    });
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prisma.hackathon.delete({ where: { id } });

    return { id };
  }

  async join(hackathonId: string, userId: string) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true, isActive: true, endDate: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon not found');
    }

    if (!hackathon.isActive) {
      throw new BadRequestException('Hackathon is not active');
    }

    if (hackathon.endDate.getTime() <= Date.now()) {
      throw new BadRequestException('Hackathon has already ended');
    }

    const existing = await this.prisma.hackathonParticipant.findUnique({
      where: { hackathonId_userId: { hackathonId, userId } },
    });

    if (existing) {
      throw new BadRequestException('You have already joined this hackathon');
    }

    try {
      return await this.prisma.hackathonParticipant.create({
        data: { hackathonId, userId },
        include: { user: { select: USER_SUMMARY } },
      });
    } catch (error) {
      // The unique (hackathonId, userId) constraint is the source of truth
      // under concurrency; two requests can pass the check above.
      if (isUniqueConstraintError(error)) {
        throw new BadRequestException('You have already joined this hackathon');
      }
      throw error;
    }
  }

  private async ensureExists(id: string) {
    const count = await this.prisma.hackathon.count({ where: { id } });
    if (count === 0) {
      throw new NotFoundException('Hackathon not found');
    }
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}