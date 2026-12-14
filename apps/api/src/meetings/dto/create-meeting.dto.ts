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

export enum MeetingCounterpartyType {
  ACCOUNT_MANAGER = 'ACCOUNT_MANAGER',
  CONSULTANT = 'CONSULTANT',
  BUSINESS = 'BUSINESS',
}

export class CreateMeetingDto {
  @ApiProperty({ enum: MeetingCounterpartyType })
  @IsEnum(MeetingCounterpartyType)
  counterpartyType: MeetingCounterpartyType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  counterpartyUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  businessId?: string;

  @ApiProperty({ example: 'Quarterly account review' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ example: 'https://meet.google.com/abc-defg-hij' })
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

  @ApiProperty()
  @IsDateString()
  startAt: string;

  @ApiProperty()
  @IsDateString()
  endAt: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  reserveSlot?: boolean;

  @ApiPropertyOptional({ default: 'Europe/London' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
