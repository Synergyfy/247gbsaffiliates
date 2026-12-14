import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { BusinessProspect } from '../business-acquisition/entities/business-prospect.entity';
import { Task, TaskType } from '../tasks/entities/task.entity';
import { TasksService } from '../tasks/tasks.service';
import { MeetingTaskConversion } from './entities/meeting-task-conversion.entity';
import { MeetingsCentralClient } from './central-meetings.client';
import { CreateMeetingDto, MeetingCounterpartyType } from './dto/create-meeting.dto';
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

export interface CentralMeeting {
  id: string;
  status: string;
  title: string;
  description?: string | null;
  business?: { id: string; businessName: string } | null;
  participants?: Array<{ userId: string; role?: string }>;
  convertedTaskId?: string | null;
  [key: string]: unknown;
}

export interface CounterpartyResponse {
  people: Array<{ userId: string; name: string; email: string; role: string }>;
  businesses: Array<{ id: string; businessName: string }>;
}

@Injectable()
export class MeetingsService {
  constructor(
    private readonly usersService: UsersService,
    private readonly central: MeetingsCentralClient,
    private readonly tasksService: TasksService,
    @InjectRepository(MeetingTaskConversion)
    private readonly conversions: Repository<MeetingTaskConversion>,
    @InjectRepository(BusinessProspect)
    private readonly prospects: Repository<BusinessProspect>,
    @InjectRepository(Task)
    private readonly tasks: Repository<Task>,
  ) {}

  private async resolveActor(userId: string): Promise<User> {
    const user = await this.usersService.findOne(userId);
    if (
      user.role !== UserRole.ACCOUNT_MANAGER &&
      user.role !== UserRole.CONSULTANT
    ) {
      throw new ForbiddenException({
        code: 'MEETING_FORBIDDEN',
        message: 'Only account managers and consultants can manage meetings.',
      });
    }
    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException({
        code: 'MEETING_FORBIDDEN',
        message: 'Your account is suspended.',
      });
    }
    if (!user.mcomUserId) {
      throw new ConflictException({
        code: 'CENTRAL_ACCOUNT_NOT_LINKED',
        message:
          'Your Central Hub account is not linked yet. Sign in through Central Hub SSO before managing meetings.',
      });
    }
    return user;
  }

  private actorCentralId(user: User): string {
    return user.mcomUserId as string;
  }

  private async withConversion<T extends CentralMeeting>(meeting: T): Promise<T> {
    if (!meeting) return meeting;
    const conversion = await this.conversions.findOne({
      where: { meetingId: meeting.id },
      select: { meetingId: true, taskId: true },
    });
    return { ...meeting, convertedTaskId: conversion?.taskId ?? null };
  }

  async list(userId: string, query: FindMeetingsQueryDto) {
    const actor = await this.resolveActor(userId);
    const response = await this.central.get<{
      items?: CentralMeeting[];
      [key: string]: unknown;
    }>(
      this.actorCentralId(actor),
      '',
      query as unknown as Record<string, unknown>,
    );
    const items = Array.isArray(response?.items) ? response.items : [];
    if (items.length === 0) return response;
    const conversions = await this.conversions.find({
      where: { meetingId: In(items.map((item) => item.id)) },
      select: { meetingId: true, taskId: true },
    });
    const byMeeting = new Map(conversions.map((row) => [row.meetingId, row.taskId]));
    return {
      ...response,
      items: items.map((item) => ({
        ...item,
        convertedTaskId: byMeeting.get(item.id) ?? null,
      })),
    };
  }

  async summary(userId: string) {
    const actor = await this.resolveActor(userId);
    return this.central.get(this.actorCentralId(actor), '/summary');
  }

  async availability(userId: string, query: AvailabilityQueryDto) {
    const actor = await this.resolveActor(userId);
    if (
      actor.role === UserRole.CONSULTANT &&
      query.counterpartyType === MeetingCounterpartyType.BUSINESS &&
      query.businessId
    ) {
      await this.assertConsultantBusinessAccess(actor, query.businessId);
    }
    return this.central.get(
      this.actorCentralId(actor),
      '/availability',
      query as unknown as Record<string, unknown>,
    );
  }

  async counterparties(userId: string, query: CounterpartiesQueryDto) {
    const actor = await this.resolveActor(userId);
    const search = query.search?.trim() || '';
    const response = await this.central.get<CounterpartyResponse>(
      this.actorCentralId(actor),
      '/counterparties',
      {
        ...(query.role ? { role: query.role } : {}),
        ...(search ? { search } : {}),
      },
    );
    const result: CounterpartyResponse = {
      people: Array.isArray(response?.people) ? response.people : [],
      businesses: Array.isArray(response?.businesses) ? response.businesses : [],
    };

    if (actor.role === UserRole.CONSULTANT) {
      const requestedRole = query.role?.trim().toUpperCase();
      if (!requestedRole || requestedRole === 'BUSINESS') {
        const localBusinesses = await this.getConsultantBusinesses(actor, search);
        const seen = new Set(result.businesses.map((business) => business.id));
        for (const business of localBusinesses) {
          if (!seen.has(business.id)) {
            result.businesses.push(business);
            seen.add(business.id);
          }
        }
      }
    }
    return result;
  }

  async create(userId: string, dto: CreateMeetingDto) {
    const actor = await this.resolveActor(userId);
    if (
      actor.role === UserRole.CONSULTANT &&
      dto.counterpartyType === MeetingCounterpartyType.BUSINESS
    ) {
      if (!dto.businessId) {
        throw new BadRequestException({
          code: 'INVALID_MEETING_COUNTERPARTY',
          message: 'Select the business you want to meet.',
        });
      }
      await this.assertConsultantBusinessAccess(actor, dto.businessId);
    }
    return this.central.post(this.actorCentralId(actor), '', dto);
  }

  async get(userId: string, meetingId: string) {
    const actor = await this.resolveActor(userId);
    const meeting = await this.central.get<CentralMeeting>(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}`,
    );
    return this.withConversion(meeting);
  }

  async update(userId: string, meetingId: string, dto: UpdateMeetingDto) {
    const actor = await this.resolveActor(userId);
    return this.central.patch(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}`,
      dto,
    );
  }

  async accept(userId: string, meetingId: string) {
    const actor = await this.resolveActor(userId);
    return this.central.post(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}/accept`,
    );
  }

  async reject(userId: string, meetingId: string, dto: RejectMeetingDto) {
    const actor = await this.resolveActor(userId);
    return this.central.post(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}/reject`,
      dto,
    );
  }

  async proposeReschedule(
    userId: string,
    meetingId: string,
    dto: ProposeRescheduleDto,
  ) {
    const actor = await this.resolveActor(userId);
    return this.central.post(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}/reschedule`,
      dto,
    );
  }

  async respondReschedule(
    userId: string,
    meetingId: string,
    proposalId: string,
    dto: RespondRescheduleDto,
  ) {
    const actor = await this.resolveActor(userId);
    return this.central.post(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}/reschedule/${encodeURIComponent(proposalId)}/respond`,
      dto,
    );
  }

  async cancel(userId: string, meetingId: string, dto: CancelMeetingDto) {
    const actor = await this.resolveActor(userId);
    return this.central.post(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}/cancel`,
      dto,
    );
  }

  async complete(userId: string, meetingId: string) {
    const actor = await this.resolveActor(userId);
    return this.central.post(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}/complete`,
    );
  }

  async convertToTask(
    userId: string,
    meetingId: string,
    dto: ConvertMeetingToTaskDto,
  ) {
    const actor = await this.resolveActor(userId);
    const meeting = await this.central.get<CentralMeeting>(
      this.actorCentralId(actor),
      `/${encodeURIComponent(meetingId)}`,
    );
    if (!meeting) {
      throw new NotFoundException({ code: 'MEETING_NOT_FOUND', message: 'Meeting not found.' });
    }
    const isParticipant = (meeting.participants ?? []).some(
      (participant) => participant.userId === actor.mcomUserId,
    );
    if (!isParticipant) {
      throw new NotFoundException({ code: 'MEETING_NOT_FOUND', message: 'Meeting not found.' });
    }
    if (meeting.status === 'CANCELLED' || meeting.status === 'REJECTED') {
      throw new BadRequestException({
        code: 'MEETING_NOT_CONVERTIBLE',
        message: 'A cancelled or declined meeting cannot be converted into a task.',
      });
    }
    if (meeting.status !== 'ACCEPTED' && meeting.status !== 'COMPLETED') {
      throw new BadRequestException({
        code: 'MEETING_NOT_CONVERTIBLE',
        message: 'Only accepted or completed meetings can be converted into a task.',
      });
    }
    const centralBusinessId = meeting.business?.id;
    if (!centralBusinessId) {
      throw new BadRequestException({
        code: 'MEETING_NOT_LINKED_TO_BUSINESS',
        message: 'Only meetings linked to a business can be converted into a task.',
      });
    }

    const existing = await this.conversions.findOne({ where: { meetingId } });
    if (existing) {
      throw new ConflictException({
        code: 'MEETING_ALREADY_CONVERTED',
        message:
          'This meeting has already been converted into a task. Open the existing task to update it.',
        taskId: existing.taskId,
      });
    }

    const task = await this.tasksService.create(userId, {
      title:
        dto.title?.trim() || `Follow-up: ${meeting.title}`.slice(0, 200),
      description:
        dto.description?.trim() ||
        meeting.description?.trim() ||
        `Actions agreed during the meeting "${meeting.title}".`,
      budget: dto.budget,
      currency: 'EUR',
      type: TaskType.ONE_TIME,
      assignedAgentId: dto.assignedAgentId,
      requiredSkills: dto.requiredSkills,
      dueDate: dto.dueDate,
      centralProjectId: dto.centralProjectId,
      centralBusinessId,
    });

    const conversion = this.conversions.create({
      meetingId,
      taskId: task.id,
      convertedByUserId: userId,
      convertedAt: new Date(),
    });
    try {
      await this.conversions.save(conversion);
    } catch (error: any) {
      if (error?.code === '23505') {
        const raced = await this.conversions.findOne({ where: { meetingId } });
        throw new ConflictException({
          code: 'MEETING_ALREADY_CONVERTED',
          message: 'This meeting has already been converted into a task.',
          taskId: raced?.taskId,
        });
      }
      throw error;
    }

    return { meeting: { ...meeting, convertedTaskId: task.id }, task };
  }

  // ── Consultant <-> business relationship helpers ──────────────────────

  private async getConsultantBusinesses(
    actor: User,
    search?: string,
  ): Promise<Array<{ id: string; businessName: string }>> {
    const [tasks, prospects] = await Promise.all([
      this.tasks.find({
        where: {
          assignedAgentId: actor.id,
          centralBusinessId: Not(IsNull()),
        },
        select: { centralBusinessId: true, centralBusinessName: true },
        order: { createdAt: 'DESC' },
        take: 200,
      }),
      this.prospects.find({
        where: {
          affiliateId: actor.id,
          centralBusinessId: Not(IsNull()),
        },
        select: {
          centralBusinessId: true,
          businessName: true,
          contactName: true,
        },
        take: 200,
      }),
    ]);

    const isUuid = (value: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

    const map = new Map<string, { id: string; businessName: string }>();
    for (const task of tasks) {
      if (
        !task.centralBusinessId ||
        !isUuid(task.centralBusinessId) ||
        map.has(task.centralBusinessId)
      ) {
        continue;
      }
      map.set(task.centralBusinessId, {
        id: task.centralBusinessId,
        businessName:
          task.centralBusinessName?.trim() ||
          `Business (${task.centralBusinessId.slice(0, 8)}...)`,
      });
    }
    for (const prospect of prospects) {
      if (
        !prospect.centralBusinessId ||
        !isUuid(prospect.centralBusinessId) ||
        map.has(prospect.centralBusinessId)
      ) {
        continue;
      }
      map.set(prospect.centralBusinessId, {
        id: prospect.centralBusinessId,
        businessName:
          prospect.businessName?.trim() ||
          prospect.contactName?.trim() ||
          `Business (${prospect.centralBusinessId.slice(0, 8)}...)`,
      });
    }

    const tokens = (search || '')
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);
    let list = Array.from(map.values());
    if (tokens.length > 0) {
      list = list.filter((business) => {
        const haystack = business.businessName.toLowerCase();
        return tokens.every((token) => haystack.includes(token));
      });
    }
    return list.sort((a, b) => a.businessName.localeCompare(b.businessName));
  }

  private async assertConsultantBusinessAccess(actor: User, businessId: string) {
    const businesses = await this.getConsultantBusinesses(actor);
    if (!businesses.some((business) => business.id === businessId)) {
      throw new ForbiddenException({
        code: 'MEETING_FORBIDDEN',
        message:
          'You can only schedule meetings with businesses you are assigned to or have acquired.',
      });
    }
  }
}
