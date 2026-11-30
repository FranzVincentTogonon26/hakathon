import 'reflect-metadata';
import {
  BadRequestException,
  ValidationPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsEmail,
  IsString,
  MinLength,
  ValidateNested,
  validate,
} from 'class-validator';
import { describe, expect, it } from 'vitest';
import { flattenValidationErrors } from './flatten-validation-errors.js';

class AddressDto {
  @IsString()
  street!: string;
}

class PayloadDto {
  @IsEmail()
  email!: string;

  @MinLength(8)
  password!: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address!: AddressDto;
}

describe('flattenValidationErrors', () => {
  it('returns one { property, message } per constraint, including nested fields', async () => {
    const dto = plainToInstance(PayloadDto, {
      email: 'not-an-email',
      password: 'short',
      address: {},
    });

    const errors = await validate(dto);
    const flattened = flattenValidationErrors(errors);

    expect(flattened).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'email' }),
        expect.objectContaining({ property: 'password' }),
        expect.objectContaining({ property: 'address.street' }),
      ]),
    );
    expect(flattened.every((item) => typeof item.message === 'string')).toBe(true);
  });

  it('the configured ValidationPipe throws a BadRequestException with the array', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException(flattenValidationErrors(errors)),
    });
    const metadata: ArgumentMetadata = { type: 'body', metatype: PayloadDto };

    await expect(
      pipe.transform({ email: 'not-an-email', password: 'short', address: {} }, metadata),
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        message: expect.arrayContaining([
          expect.objectContaining({ property: 'email' }),
        ]),
      },
    });
  });
});