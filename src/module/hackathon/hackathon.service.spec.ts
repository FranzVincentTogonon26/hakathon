import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../lib/database/prisma.service.js';
import { HackathonService } from './hackathon.service.js';

function createPrismaMock() {
  return {
    hackathon: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    hackathonParticipant: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };
}

describe('HackathonService', () => {
  it('creates a hackathon with the author id and mapped dates', async () => {
    const prisma = createPrismaMock();
    const service = new HackathonService(prisma as unknown as PrismaService);
    const startsAt = new Date('2099-01-01T00:00:00.000Z');
    const endsAt = new Date('2099-01-02T00:00:00.000Z');
    prisma.hackathon.create.mockResolvedValue({ id: 'h1' });

    await service.create({ name: 'Hack', startsAt, endsAt }, 'user-1');

    expect(prisma.hackathon.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Hack',
        startDate: startsAt,
        endDate: endsAt,
        isActive: true,
        authorId: 'user-1',
      }),
    });
  });

  it('throws NotFound when updating a missing hackathon', async () => {
    const prisma = createPrismaMock();
    const service = new HackathonService(prisma as unknown as PrismaService);
    prisma.hackathon.count.mockResolvedValue(0);

    await expect(service.update('missing', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws NotFound when reading a missing hackathon', async () => {
    const prisma = createPrismaMock();
    const service = new HackathonService(prisma as unknown as PrismaService);
    prisma.hackathon.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  describe('join', () => {
    const openHackathon = {
      id: 'h1',
      isActive: true,
      endDate: new Date('2099-01-02T00:00:00.000Z'),
    };

    it('creates a participant when the hackathon is open', async () => {
      const prisma = createPrismaMock();
      const service = new HackathonService(prisma as unknown as PrismaService);
      prisma.hackathon.findUnique.mockResolvedValue(openHackathon);
      prisma.hackathonParticipant.findUnique.mockResolvedValue(null);
      const created = { id: 'p1', hackathonId: 'h1', userId: 'u1' };
      prisma.hackathonParticipant.create.mockResolvedValue(created);

      await expect(service.join('h1', 'u1')).resolves.toBe(created);
      expect(prisma.hackathonParticipant.create).toHaveBeenCalledWith({
        data: { hackathonId: 'h1', userId: 'u1' },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });
    });

    it('throws NotFound when the hackathon does not exist', async () => {
      const prisma = createPrismaMock();
      const service = new HackathonService(prisma as unknown as PrismaService);
      prisma.hackathon.findUnique.mockResolvedValue(null);

      await expect(service.join('missing', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws BadRequest when the hackathon is inactive', async () => {
      const prisma = createPrismaMock();
      const service = new HackathonService(prisma as unknown as PrismaService);
      prisma.hackathon.findUnique.mockResolvedValue({
        ...openHackathon,
        isActive: false,
      });

      await expect(service.join('h1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws BadRequest when the hackathon has ended', async () => {
      const prisma = createPrismaMock();
      const service = new HackathonService(prisma as unknown as PrismaService);
      prisma.hackathon.findUnique.mockResolvedValue({
        ...openHackathon,
        endDate: new Date('2000-01-01T00:00:00.000Z'),
      });

      await expect(service.join('h1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws BadRequest when the user already joined', async () => {
      const prisma = createPrismaMock();
      const service = new HackathonService(prisma as unknown as PrismaService);
      prisma.hackathon.findUnique.mockResolvedValue(openHackathon);
      prisma.hackathonParticipant.findUnique.mockResolvedValue({ id: 'p1' });

      await expect(service.join('h1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.hackathonParticipant.create).not.toHaveBeenCalled();
    });

    it('maps a unique constraint violation to BadRequest', async () => {
      const prisma = createPrismaMock();
      const service = new HackathonService(prisma as unknown as PrismaService);
      prisma.hackathon.findUnique.mockResolvedValue(openHackathon);
      prisma.hackathonParticipant.findUnique.mockResolvedValue(null);
      prisma.hackathonParticipant.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.join('h1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});