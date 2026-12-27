import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class QueryFoundationalEnrolmentsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

export class QueryFoundationalSubmissionsDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

export class ReviewFoundationalSubmissionDto {
  @IsIn(['APPROVED', 'CHANGES_REQUESTED', 'REJECTED'])
  decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  evidenceUrls?: string[];
}

export class VerifyFoundationalActivityDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class FinalReviewFoundationalDto {
  @IsIn(['APPROVED', 'CHANGES_REQUESTED', 'REFERRED'])
  decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REFERRED';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  requestedChanges?: string;
}

export class DecideRecommendationDto {
  @IsIn(['APPROVED', 'DISMISSED'])
  decision: 'APPROVED' | 'DISMISSED';
}
