import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { UserStatus } from '../users/entities/user.entity';
import { FoundationalCentralClient } from '../foundational-programme/central-foundational.client';
import {
  CreateStaffNominationDto,
  QueryStaffNominationsDto,
} from './dto/business-nomination.dto';

@Injectable()
export class BusinessNominationsService {
  constructor(
    private readonly usersService: UsersService,
    private readonly central: FoundationalCentralClient,
  ) {}

  private async resolveCentralStaffId(localUserId: string): Promise<string> {
    const user = await this.usersService.findOne(localUserId);
    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Your account is suspended.');
    }
    if (!user?.mcomUserId) {
      throw new ConflictException({
        code: 'CENTRAL_ACCOUNT_NOT_LINKED',
        message:
          'Your account is not linked to a Central Hub staff identity. Sign in with MCOM Central SSO first.',
      });
    }
    return user.mcomUserId;
  }

  private staffPath(staffId: string, suffix: string): string {
    return `/ecosystem/business-nominations/staff/${encodeURIComponent(staffId)}${suffix}`;
  }

  async searchPlaces(localUserId: string, query: string) {
    const staffId = await this.resolveCentralStaffId(localUserId);
    return this.central.getEcosystem(this.staffPath(staffId, '/search'), {
      query,
    });
  }

  async listNominations(localUserId: string, query: QueryStaffNominationsDto) {
    const staffId = await this.resolveCentralStaffId(localUserId);
    return this.central.getEcosystem(this.staffPath(staffId, '/nominations'), {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search ? { search: query.search } : {}),
    });
  }

  async createNomination(localUserId: string, dto: CreateStaffNominationDto) {
    const staffId = await this.resolveCentralStaffId(localUserId);
    return this.central.postEcosystem(
      this.staffPath(staffId, '/nominations'),
      dto,
    );
  }

  async resendInvitation(localUserId: string, nominationId: string) {
    const staffId = await this.resolveCentralStaffId(localUserId);
    return this.central.postEcosystem(
      this.staffPath(
        staffId,
        `/nominations/${encodeURIComponent(nominationId)}/resend`,
      ),
      {},
    );
  }

  async cancelNomination(localUserId: string, nominationId: string) {
    const staffId = await this.resolveCentralStaffId(localUserId);
    return this.central.postEcosystem(
      this.staffPath(
        staffId,
        `/nominations/${encodeURIComponent(nominationId)}/cancel`,
      ),
      {},
    );
  }
}
