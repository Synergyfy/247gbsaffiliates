import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { MeetingsService } from './meetings.service';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { FindMeetingsQueryDto } from './dto/find-meetings.dto';
import {
  AvailabilityQueryDto,
  CancelMeetingDto,
  CounterpartiesQueryDto,
  ProposeRescheduleDto,
  RejectMeetingDto,
  RespondRescheduleDto,
  UpdateMeetingDto,
} from './dto/meeting-action.dto';
import { ConvertMeetingToTaskDto } from './dto/convert-meeting-to-task.dto';

interface AuthenticatedRequest {
  user: { userId: string; role: UserRole };
}

@ApiTags('meetings')
@ApiBearerAuth()
@Controller('meetings')
@UseGuards(RolesGuard)
@Roles(UserRole.ACCOUNT_MANAGER, UserRole.CONSULTANT)
export class MeetingsController {
  constructor(private readonly meetingsService: MeetingsService) {}

  @Get()
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: FindMeetingsQueryDto,
  ) {
    return this.meetingsService.list(req.user.userId, query);
  }

  @Get('summary')
  summary(@Request() req: AuthenticatedRequest) {
    return this.meetingsService.summary(req.user.userId);
  }

  @Get('counterparties')
  counterparties(
    @Request() req: AuthenticatedRequest,
    @Query() query: CounterpartiesQueryDto,
  ) {
    return this.meetingsService.counterparties(req.user.userId, query);
  }

  @Get('availability')
  availability(
    @Request() req: AuthenticatedRequest,
    @Query() query: AvailabilityQueryDto,
  ) {
    return this.meetingsService.availability(req.user.userId, query);
  }

  @Post()
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreateMeetingDto) {
    return this.meetingsService.create(req.user.userId, dto);
  }

  @Get(':id')
  findOne(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingsService.get(req.user.userId, id);
  }

  @Patch(':id')
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMeetingDto,
  ) {
    return this.meetingsService.update(req.user.userId, id, dto);
  }

  @Post(':id/accept')
  accept(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingsService.accept(req.user.userId, id);
  }

  @Post(':id/reject')
  reject(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectMeetingDto,
  ) {
    return this.meetingsService.reject(req.user.userId, id, dto);
  }

  @Post(':id/reschedule')
  reschedule(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProposeRescheduleDto,
  ) {
    return this.meetingsService.proposeReschedule(req.user.userId, id, dto);
  }

  @Post(':id/reschedule/:proposalId/respond')
  respondReschedule(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
    @Body() dto: RespondRescheduleDto,
  ) {
    return this.meetingsService.respondReschedule(
      req.user.userId,
      id,
      proposalId,
      dto,
    );
  }

  @Post(':id/cancel')
  cancel(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelMeetingDto,
  ) {
    return this.meetingsService.cancel(req.user.userId, id, dto);
  }

  @Post(':id/complete')
  complete(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingsService.complete(req.user.userId, id);
  }

  @Post(':id/convert-to-task')
  convertToTask(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertMeetingToTaskDto,
  ) {
    return this.meetingsService.convertToTask(req.user.userId, id, dto);
  }
}
