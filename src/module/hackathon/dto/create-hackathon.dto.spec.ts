import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateHackathonDto } from './create-hackathon.dto.js';

const FUTURE = {
  startsAt: '2099-01-01T00:00:00.000Z',
  endsAt: '2099-01-02T00:00:00.000Z',
};

function validatePayload(payload: Record<string, unknown>) {
  return validate(plainToInstance(CreateHackathonDto, payload));
}

describe('CreateHackathonDto', () => {
  it('accepts a valid payload and transforms date strings to Date', async () => {
    const dto = plainToInstance(CreateHackathonDto, { name: 'Hack', ...FUTURE });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.startsAt).toBeInstanceOf(Date);
    expect(dto.endsAt).toBeInstanceOf(Date);
  });

  it('rejects a name shorter than 3 characters', async () => {
    const errors = await validatePayload({ name: 'ab', ...FUTURE });

    expect(errors.map((error) => error.property)).toContain('name');
  });

  it('rejects a description shorter than 10 characters', async () => {
    const errors = await validatePayload({ name: 'Hack', description: 'too short', ...FUTURE });

    expect(errors.map((error) => error.property)).toContain('description');
  });

  it('rejects a start date in the past', async () => {
    const errors = await validatePayload({
      name: 'Hack',
      startsAt: '2000-01-01T00:00:00.000Z',
      endsAt: FUTURE.endsAt,
    });

    expect(errors.map((error) => error.property)).toContain('startsAt');
  });

  it('rejects an invalid date string', async () => {
    const errors = await validatePayload({
      name: 'Hack',
      startsAt: 'not-a-date',
      endsAt: FUTURE.endsAt,
    });

    expect(errors.map((error) => error.property)).toContain('startsAt');
  });

  it('accepts an optional isActive boolean', async () => {
    const withFlag = await validatePayload({ name: 'Hack', isActive: false, ...FUTURE });
    const withoutFlag = await validatePayload({ name: 'Hack', ...FUTURE });

    expect(withFlag).toHaveLength(0);
    expect(withoutFlag).toHaveLength(0);
  });
});