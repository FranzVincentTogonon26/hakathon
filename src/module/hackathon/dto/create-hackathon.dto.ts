import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsOptional,
  IsString,
  MaxLength,
  MinDate,
  MinLength,
} from 'class-validator';

export class CreateHackathonDto {
  @IsString()
  @MinLength(3)
  name!: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  description?: string;

  @Type(() => Date)
  @IsDate({ message: 'startsAt must be a valid date' })
  @MinDate(() => new Date(), { message: 'startsAt must be in the future' })
  startsAt!: Date;

  @Type(() => Date)
  @IsDate({ message: 'endsAt must be a valid date' })
  @MinDate(() => new Date(), { message: 'endsAt must be in the future' })
  endsAt!: Date;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}