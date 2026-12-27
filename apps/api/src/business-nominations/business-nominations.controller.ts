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
import { BusinessNominationsService } from './business-nominations.service';
import {
  CreateStaffNominationDto,
  QueryStaffNominationsDto,
} from './dto/business-nomination.dto';

interface AuthenticatedRequest {
  user: { userId: string; role: UserRole };
}

@ApiTags('business-nominations')
@ApiBearerAuth()
@Controller('business-nominations')
@UseGuards(RolesGuard)
@Roles(UserRole.ACCOUNT_MANAGER, UserRole.AGENT, UserRole.CONSULTANT)
export class BusinessNominationsController {
  constructor(private readonly service: BusinessNominationsService) {}

  @Get('search')
  search(
    @Request() req: AuthenticatedRequest,
    @Query('query') query: string,
  ) {
    return this.service.searchPlaces(req.user.userId, query || '');
  }

  @Get()
  list(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryStaffNominationsDto,
  ) {
    return this.service.listNominations(req.user.userId, query);
  }

  @Post()
  create(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateStaffNominationDto,
  ) {
    return this.service.createNomination(req.user.userId, dto);
  }

  @Post(':id/resend')
  resend(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.resendInvitation(req.user.userId, id);
  }

  @Post(':id/cancel')
  cancel(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.cancelNomination(req.user.userId, id);
  }
}
