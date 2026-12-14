/**
 * One-off, idempotent backfill: copies legacy 247GBS `appointments` rows into
 * Central Hub meetings and seeds `meeting_task_conversions` for any session
 * that was already converted into a task.
 *
 * Usage:
 *   npm run backfill:meetings --workspace=@247gbsaffiliates/api
 *   (or: npx ts-node src/meetings/backfill-legacy-appointments.ts)
 *
 * Re-running is safe: Central Hub deduplicates by `externalRef`
 * (`247-appointment:<appointmentId>`) and conversion rows use ON CONFLICT DO NOTHING.
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { MeetingsCentralClient } from './central-meetings.client';

interface LegacyAppointmentRow {
  id: string;
  consultantId: string;
  clientBusinessId: string;
  title: string;
  notes: string | null;
  scheduledAt: Date;
  durationMinutes: number;
  meetingUrl: string | null;
  status: string;
  convertedTaskId: string | null;
  convertedAt: Date | null;
  createdAt: Date;
}

interface LocalUserRow {
  id: string;
  email: string;
  role: string;
  mcomUserId: string | null;
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const dataSource = app.get(DataSource);
    const central = app.get(MeetingsCentralClient);

    const appointments = await dataSource.query(
      `SELECT "id", "consultantId", "clientBusinessId", "title", "notes",
              "scheduledAt", "durationMinutes", "meetingUrl", "status",
              "convertedTaskId", "convertedAt", "createdAt"
       FROM "appointments"
       ORDER BY "createdAt" ASC`,
    ) as LegacyAppointmentRow[];

    const stats = { total: appointments.length, imported: 0, skipped: 0, failed: 0, conversions: 0 };

    for (const appointment of appointments) {
      try {
        const users = await dataSource.query(
          `SELECT "id", "email", "role", "mcomUserId" FROM "users" WHERE "id" = $1 LIMIT 1`,
          [appointment.consultantId],
        ) as LocalUserRow[];
        const consultant = users[0];
        if (!consultant) {
          stats.skipped += 1;
          console.warn(`[backfill] skip ${appointment.id}: consultant user not found`);
          continue;
        }
        if (consultant.role !== 'consultant' && consultant.role !== 'account_manager') {
          stats.skipped += 1;
          console.warn(
            `[backfill] skip ${appointment.id}: role ${consultant.role} is not a meeting role`,
          );
          continue;
        }
        if (!consultant.mcomUserId) {
          stats.skipped += 1;
          console.warn(
            `[backfill] skip ${appointment.id}: user ${consultant.email} has no Central Hub link`,
          );
          continue;
        }

        const imported = await central.post<{ id: string }>(
          consultant.mcomUserId,
          '/import-legacy',
          {
            externalRef: `247-appointment:${appointment.id}`,
            clientBusinessId: appointment.clientBusinessId,
            title: appointment.title,
            notes: appointment.notes ?? undefined,
            scheduledAt: new Date(appointment.scheduledAt).toISOString(),
            durationMinutes: appointment.durationMinutes,
            meetingUrl: appointment.meetingUrl ?? undefined,
            legacyStatus: appointment.status,
            createdAt: new Date(appointment.createdAt).toISOString(),
          },
        );
        stats.imported += 1;

        if (appointment.convertedTaskId && imported?.id) {
          await dataSource.query(
            `INSERT INTO "meeting_task_conversions"
               ("meetingId", "taskId", "convertedByUserId", "convertedAt")
             VALUES ($1, $2, $3, $4)
             ON CONFLICT ("meetingId") DO NOTHING`,
            [
              imported.id,
              appointment.convertedTaskId,
              consultant.id,
              appointment.convertedAt ?? new Date(),
            ],
          );
          stats.conversions += 1;
        }
      } catch (error: any) {
        stats.failed += 1;
        console.error(
          `[backfill] failed ${appointment.id}: ${
            error?.response?.message || error?.message || String(error)
          }`,
        );
      }
    }

    console.log('[backfill] completed', stats);
    if (stats.failed > 0) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error('[backfill] fatal', error);
  process.exit(1);
});
