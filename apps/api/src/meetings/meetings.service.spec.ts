import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { MeetingCounterpartyType } from './dto/create-meeting.dto';
import { MeetingsService } from './meetings.service';
import { UserRole, UserStatus } from '../users/entities/user.entity';
import { TaskType } from '../tasks/entities/task.entity';

const consultantActor = {
  id: 'local-consultant-1',
  role: UserRole.CONSULTANT,
  status: UserStatus.ACTIVE,
  mcomUserId: 'central-consultant-1',
  email: 'consultant@test',
};

const managerActor = {
  id: 'local-manager-1',
  role: UserRole.ACCOUNT_MANAGER,
  status: UserStatus.ACTIVE,
  mcomUserId: 'central-manager-1',
  email: 'manager@test',
};

function buildHarness() {
  const usersService = { findOne: jest.fn() };
  const central = {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
  };
  const tasksService = { create: jest.fn() };
  const conversions = {
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((value: Record<string, unknown>) => value),
    save: jest.fn((value: Record<string, unknown>) => Promise.resolve(value)),
  };
  const prospects = { find: jest.fn().mockResolvedValue([]) };
  const tasks = { find: jest.fn().mockResolvedValue([]) };
  const service = new MeetingsService(
    usersService as never,
    central as never,
    tasksService as never,
    conversions as never,
    prospects as never,
    tasks as never,
  );
  return { service, usersService, central, tasksService, conversions, prospects, tasks };
}

function meeting(overrides: Record<string, unknown> = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    status: 'ACCEPTED',
    title: 'Growth review',
    description: 'Review the plan.',
    business: { id: 'biz-1', businessName: 'Acme Ltd' },
    participants: [
      { userId: 'central-consultant-1', role: 'CONSULTANT' },
      { userId: 'central-owner-1', role: 'BUSINESS_OWNER' },
    ],
    ...overrides,
  };
}

describe('MeetingsService (247GBS proxy)', () => {
  it('derives the Central actor from the local user mcomUserId and proxies list', async () => {
    const { service, usersService, central } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    central.get.mockResolvedValue({ items: [], meta: { total: 0 } });

    const query = { page: 1, limit: 20 } as any;
    const result = await service.list('local-consultant-1', query);

    expect(result).toEqual({ items: [], meta: { total: 0 } });
    expect(central.get).toHaveBeenCalledWith('central-consultant-1', '', query);
  });

  it('enriches meeting detail and list with convertedTaskId in a single query', async () => {
    const { service, usersService, central, conversions } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    central.get.mockResolvedValueOnce({ items: [meeting()], meta: { total: 1 } });
    conversions.find.mockResolvedValue([{ meetingId: meeting().id, taskId: 'task-9' }]);

    const listed = await service.list('local-consultant-1', {} as any);
    expect((listed as any).items[0].convertedTaskId).toBe('task-9');
    expect(conversions.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ meetingId: expect.anything() }) }),
    );

    central.get.mockResolvedValueOnce(meeting());
    conversions.findOne.mockResolvedValue({ meetingId: meeting().id, taskId: 'task-9' });
    const detail = await service.get('local-consultant-1', meeting().id as string);
    expect(detail.convertedTaskId).toBe('task-9');
  });

  it('rejects users without a linked Central Hub account', async () => {
    const { service, usersService, central } = buildHarness();
    usersService.findOne.mockResolvedValue({
      ...consultantActor,
      mcomUserId: null,
    });

    await expect(service.list('local-consultant-1', {} as any)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(central.get).not.toHaveBeenCalled();
  });

  const ALLOWED_BIZ = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const BETA_BIZ = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  it('blocks consultants from scheduling with unassociated businesses', async () => {
    const { service, usersService, central, prospects, tasks } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    prospects.find.mockResolvedValue([
      { centralBusinessId: ALLOWED_BIZ, businessName: 'Allowed Ltd', contactName: null },
    ]);
    tasks.find.mockResolvedValue([]);

    await expect(
      service.create('local-consultant-1', {
        counterpartyType: MeetingCounterpartyType.BUSINESS,
        businessId: '22222222-2222-4222-8222-222222222222',
        title: 'Review call',
        startAt: '2026-12-20T10:00:00.000Z',
        endAt: '2026-12-20T11:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(central.post).not.toHaveBeenCalled();
  });

  it('allows consultants to schedule with associated businesses', async () => {
    const { service, usersService, central, prospects, tasks } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    prospects.find.mockResolvedValue([
      { centralBusinessId: ALLOWED_BIZ, businessName: 'Allowed Ltd', contactName: null },
    ]);
    tasks.find.mockResolvedValue([]);
    central.post.mockResolvedValue(meeting());

    const dto = {
      counterpartyType: MeetingCounterpartyType.BUSINESS,
      businessId: ALLOWED_BIZ,
      title: 'Review call',
      startAt: '2026-12-20T10:00:00.000Z',
      endAt: '2026-12-20T11:00:00.000Z',
      reserveSlot: true,
    };
    const result = await service.create('local-consultant-1', dto);

    expect(result.id).toBe(meeting().id);
    expect(central.post).toHaveBeenCalledWith('central-consultant-1', '', dto);
  });

  it('merges local consultant business assignments into counterparties without duplicates', async () => {
    const { service, usersService, central, prospects, tasks } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    central.get.mockResolvedValue({
      people: [
        {
          userId: 'central-manager-1',
          name: 'Ada Manager',
          email: 'ada@test',
          role: 'ACCOUNT_MANAGER',
        },
      ],
      businesses: [],
    });
    tasks.find.mockResolvedValue([
      { centralBusinessId: ALLOWED_BIZ, centralBusinessName: 'Acme Ltd' },
    ]);
    prospects.find.mockResolvedValue([
      { centralBusinessId: ALLOWED_BIZ, businessName: 'Acme Ltd', contactName: null },
      { centralBusinessId: BETA_BIZ, businessName: 'Beta Studio', contactName: null },
    ]);

    const result = await service.counterparties('local-consultant-1', {
      search: 'bet',
    });

    expect(result.people).toHaveLength(1);
    expect(result.businesses).toEqual([{ id: BETA_BIZ, businessName: 'Beta Studio' }]);
  });

  it('returns assigned businesses for account managers from CHS counterparties', async () => {
    const { service, usersService, central } = buildHarness();
    usersService.findOne.mockResolvedValue(managerActor);
    central.get.mockResolvedValue({
      people: [
        {
          userId: 'central-consultant-1',
          name: 'Cleo Consultant',
          email: 'cleo@test',
          role: 'CONSULTANT',
        },
      ],
      businesses: [{ id: 'biz-1', businessName: 'Acme Ltd' }],
    });

    const result = await service.counterparties('local-manager-1', {});
    expect(result.businesses).toEqual([{ id: 'biz-1', businessName: 'Acme Ltd' }]);
    expect(central.get).toHaveBeenCalledWith('central-manager-1', '/counterparties', {});
  });

  it('validates consultant business access for availability lookups', async () => {
    const { service, usersService, central, prospects, tasks } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    prospects.find.mockResolvedValue([]);
    tasks.find.mockResolvedValue([]);

    await expect(
      service.availability('local-consultant-1', {
        from: '2026-12-20T00:00:00.000Z',
        to: '2026-12-21T00:00:00.000Z',
        counterpartyType: MeetingCounterpartyType.BUSINESS,
        businessId: 'unassociated-biz',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(central.get).not.toHaveBeenCalled();
  });

  it('converts an accepted meeting into a billable EUR task linked to its business', async () => {
    const { service, usersService, central, tasksService, conversions } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    central.get.mockResolvedValue(meeting());
    conversions.findOne.mockResolvedValue(null);
    tasksService.create.mockResolvedValue({ id: 'task-1', title: 'Follow-up' });

    const result = await service.convertToTask(
      'local-consultant-1',
      '11111111-1111-4111-8111-111111111111',
      { budget: 500 },
    );

    expect(tasksService.create).toHaveBeenCalledWith(
      'local-consultant-1',
      expect.objectContaining({
        budget: 500,
        currency: 'EUR',
        type: TaskType.ONE_TIME,
        centralBusinessId: 'biz-1',
        title: 'Follow-up: Growth review',
      }),
    );
    expect(conversions.save).toHaveBeenCalledWith(
      expect.objectContaining({
        meetingId: '11111111-1111-4111-8111-111111111111',
        taskId: 'task-1',
        convertedByUserId: 'local-consultant-1',
      }),
    );
    expect(result.task.id).toBe('task-1');
  });

  it('refuses to convert terminal meetings and duplicate conversions', async () => {
    const { service, usersService, central, tasksService, conversions } = buildHarness();
    usersService.findOne.mockResolvedValue(consultantActor);
    central.get.mockResolvedValue(meeting({ status: 'CANCELLED' }));
    await expect(
      service.convertToTask('local-consultant-1', meeting().id as string, { budget: 100 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    central.get.mockResolvedValue(meeting());
    conversions.findOne.mockResolvedValue({ taskId: 'task-existing' });
    await expect(
      service.convertToTask('local-consultant-1', meeting().id as string, { budget: 100 }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'MEETING_ALREADY_CONVERTED',
        taskId: 'task-existing',
      }),
    });
    expect(tasksService.create).not.toHaveBeenCalled();
  });

  it('does not let a non-participant convert a meeting', async () => {
    const { service, usersService, central, tasksService } = buildHarness();
    usersService.findOne.mockResolvedValue({
      ...consultantActor,
      mcomUserId: 'central-other',
    });
    central.get.mockResolvedValue(meeting());

    await expect(
      service.convertToTask('local-consultant-1', meeting().id as string, { budget: 100 }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'MEETING_NOT_FOUND' }),
    });
    expect(tasksService.create).not.toHaveBeenCalled();
  });
});
