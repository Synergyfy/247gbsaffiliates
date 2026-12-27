import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { FoundationalCentralClient } from './central-foundational.client';
import {
  DecideRecommendationDto,
  FinalReviewFoundationalDto,
  QueryFoundationalEnrolmentsDto,
  QueryFoundationalSubmissionsDto,
  ReviewFoundationalSubmissionDto,
  VerifyFoundationalActivityDto,
} from './dto/foundational-staff.dto';

const ALLOWED_ROLES: UserRole[] = [
  UserRole.ACCOUNT_MANAGER,
  UserRole.AGENT,
  UserRole.CONSULTANT,
];

@Injectable()
export class FoundationalProgrammeService {
  constructor(
    private readonly usersService: UsersService,
    private readonly central: FoundationalCentralClient,
  ) {}

  private async resolveCentralStaffId(
    userId: string,
    allowedRoles: UserRole[] = ALLOWED_ROLES,
  ): Promise<string> {
    const user: User = await this.usersService.findOne(userId);
    if (!allowedRoles.includes(user.role)) {
      throw new ForbiddenException(
        'You do not have permission to manage Foundational Access Programme reviews.',
      );
    }
    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Your account is suspended.');
    }
    if (!user.mcomUserId) {
      throw new ConflictException({
        code: 'CENTRAL_ACCOUNT_NOT_LINKED',
        message:
          'Your Central Hub account is not linked yet. Sign in through Central Hub SSO first.',
      });
    }
    return user.mcomUserId;
  }

  private cleanParams(query?: Record<string, unknown>): Record<string, unknown> {
    const cleaned: Record<string, unknown> = {};
    if (!query) return cleaned;
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) continue;
        cleaned[key] = trimmed;
      } else {
        cleaned[key] = value;
      }
    }
    return cleaned;
  }

  async listEnrolments(userId: string, query: QueryFoundationalEnrolmentsDto) {
    const staffId = await this.resolveCentralStaffId(userId);
    return this.central.get(
      staffId,
      '/enrolments',
      this.cleanParams(query as Record<string, unknown>),
    );
  }

  async getEnrolment(userId: string, enrolmentId: string) {
    const staffId = await this.resolveCentralStaffId(userId);
    return this.central.get(staffId, `/enrolments/${encodeURIComponent(enrolmentId)}`);
  }

  async listSubmissions(userId: string, query: QueryFoundationalSubmissionsDto) {
    const staffId = await this.resolveCentralStaffId(userId);
    return this.central.get(
      staffId,
      '/submissions',
      this.cleanParams(query as Record<string, unknown>),
    );
  }

  async reviewSubmission(
    userId: string,
    submissionId: string,
    dto: ReviewFoundationalSubmissionDto,
  ) {
    const staffId = await this.resolveCentralStaffId(userId);
    return this.central.post(
      staffId,
      `/submissions/${encodeURIComponent(submissionId)}/review`,
      dto,
    );
  }

  async verifyActivity(
    userId: string,
    enrolmentId: string,
    activityId: string,
    dto: VerifyFoundationalActivityDto,
  ) {
    const staffId = await this.resolveCentralStaffId(userId);
    return this.central.post(
      staffId,
      `/enrolments/${encodeURIComponent(enrolmentId)}/activities/${encodeURIComponent(activityId)}/verify`,
      dto ?? {},
    );
  }

  async finalReview(
    userId: string,
    enrolmentId: string,
    dto: FinalReviewFoundationalDto,
  ) {
    const staffId = await this.resolveCentralStaffId(userId, [
      UserRole.ACCOUNT_MANAGER,
    ]);
    return this.central.post(
      staffId,
      `/enrolments/${encodeURIComponent(enrolmentId)}/final-review`,
      dto,
    );
  }

  async decideRecommendation(
    userId: string,
    enrolmentId: string,
    resultId: string,
    dto: DecideRecommendationDto,
  ) {
    const staffId = await this.resolveCentralStaffId(userId, [
      UserRole.ACCOUNT_MANAGER,
    ]);
    return this.central.post(
      staffId,
      `/enrolments/${encodeURIComponent(enrolmentId)}/progression/${encodeURIComponent(resultId)}/decision`,
      dto,
    );
  }
}
