import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { FoundationalProgrammeService } from './foundational-programme.service';
import {
  DecideRecommendationDto,
  FinalReviewFoundationalDto,
  QueryFoundationalEnrolmentsDto,
  QueryFoundationalSubmissionsDto,
  ReviewFoundationalSubmissionDto,
  VerifyFoundationalActivityDto,
} from './dto/foundational-staff.dto';

interface AuthenticatedRequest {
  user: { userId: string; role: UserRole };
}

@ApiTags('foundational-programme')
@ApiBearerAuth()
@Controller('foundational-programme')
@UseGuards(RolesGuard)
@Roles(UserRole.ACCOUNT_MANAGER, UserRole.AGENT, UserRole.CONSULTANT)
export class FoundationalProgrammeController {
  constructor(private readonly service: FoundationalProgrammeService) {}

  @Get('enrolments')
  listEnrolments(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryFoundationalEnrolmentsDto,
  ) {
    return this.service.listEnrolments(req.user.userId, query);
  }

  @Get('enrolments/:enrolmentId')
  getEnrolment(
    @Request() req: AuthenticatedRequest,
    @Param('enrolmentId') enrolmentId: string,
  ) {
    return this.service.getEnrolment(req.user.userId, enrolmentId);
  }

  @Get('submissions')
  listSubmissions(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryFoundationalSubmissionsDto,
  ) {
    return this.service.listSubmissions(req.user.userId, query);
  }

  @Post('submissions/:submissionId/review')
  reviewSubmission(
    @Request() req: AuthenticatedRequest,
    @Param('submissionId') submissionId: string,
    @Body() dto: ReviewFoundationalSubmissionDto,
  ) {
    return this.service.reviewSubmission(req.user.userId, submissionId, dto);
  }

  @Post('enrolments/:enrolmentId/activities/:activityId/verify')
  verifyActivity(
    @Request() req: AuthenticatedRequest,
    @Param('enrolmentId') enrolmentId: string,
    @Param('activityId') activityId: string,
    @Body() dto: VerifyFoundationalActivityDto,
  ) {
    return this.service.verifyActivity(
      req.user.userId,
      enrolmentId,
      activityId,
      dto,
    );
  }

  @Post('enrolments/:enrolmentId/final-review')
  @Roles(UserRole.ACCOUNT_MANAGER)
  finalReview(
    @Request() req: AuthenticatedRequest,
    @Param('enrolmentId') enrolmentId: string,
    @Body() dto: FinalReviewFoundationalDto,
  ) {
    return this.service.finalReview(req.user.userId, enrolmentId, dto);
  }

  @Post('enrolments/:enrolmentId/progression/:resultId/decision')
  @Roles(UserRole.ACCOUNT_MANAGER)
  decideRecommendation(
    @Request() req: AuthenticatedRequest,
    @Param('enrolmentId') enrolmentId: string,
    @Param('resultId') resultId: string,
    @Body() dto: DecideRecommendationDto,
  ) {
    return this.service.decideRecommendation(
      req.user.userId,
      enrolmentId,
      resultId,
      dto,
    );
  }
}
