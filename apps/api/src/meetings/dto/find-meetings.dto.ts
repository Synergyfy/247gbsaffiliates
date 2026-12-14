import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum MeetingStatusDto {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  RESCHEDULE_PENDING = 'RESCHEDULE_PENDING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
}

export enum MeetingTypeDto {
  BUSINESS_ACCOUNT_MANAGER = 'BUSINESS_ACCOUNT_MANAGER',
  BUSINESS_CONSULTANT = 'BUSINESS_CONSULTANT',
  ACCOUNT_MANAGER_CONSULTANT = 'ACCOUNT_MANAGER_CONSULTANT',
}

const toBoolean = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1' || value === 1;

export class FindMeetingsQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: MeetingStatusDto })
  @IsOptional()
  @IsEnum(MeetingStatusDto)
  status?: MeetingStatusDto;

  @ApiPropertyOptional({ enum: MeetingTypeDto })
  @IsOptional()
  @IsEnum(MeetingTypeDto)
  type?: MeetingTypeDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  upcoming?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
