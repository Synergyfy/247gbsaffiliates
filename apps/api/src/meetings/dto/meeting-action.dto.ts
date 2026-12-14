import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MeetingCounterpartyType } from './create-meeting.dto';

export class RejectMeetingDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(1000)
  reason: string;
}

export class ProposeRescheduleDto {
  @ApiProperty()
  @IsDateString()
  startAt: string;

  @ApiProperty()
  @IsDateString()
  endAt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false,
    },
    { message: 'meetingUrl must be a valid http(s) meeting link.' },
  )
  @MaxLength(2048)
  meetingUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  reserveSlot?: boolean;
}

export enum RescheduleDecisionDto {
  ACCEPT = 'ACCEPT',
  REJECT = 'REJECT',
}

export class RespondRescheduleDto {
  @ApiProperty({ enum: RescheduleDecisionDto })
  @IsEnum(RescheduleDecisionDto)
  decision: RescheduleDecisionDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class CancelMeetingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class UpdateMeetingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false,
    },
    { message: 'meetingUrl must be a valid http(s) meeting link.' },
  )
  @MaxLength(2048)
  meetingUrl?: string;
}

export class AvailabilityQueryDto {
  @ApiProperty()
  @IsDateString()
  from: string;

  @ApiProperty()
  @IsDateString()
  to: string;

  @ApiPropertyOptional({ enum: MeetingCounterpartyType })
  @IsOptional()
  @IsEnum(MeetingCounterpartyType)
  counterpartyType?: MeetingCounterpartyType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  counterpartyUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  businessId?: string;
}

export class CounterpartiesQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
