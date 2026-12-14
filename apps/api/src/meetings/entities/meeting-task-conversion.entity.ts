import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

/**
 * Links a Central Hub meeting to the local 247GBS task created from it.
 * One meeting can be converted at most once (meetingId is the primary key).
 */
@Entity('meeting_task_conversions')
export class MeetingTaskConversion {
  @PrimaryColumn({ type: 'uuid' })
  meetingId: string;

  @Index({ unique: true })
  @Column({ type: 'uuid' })
  taskId: string;

  @Column({ type: 'uuid', nullable: true })
  convertedByUserId: string | null;

  @Column({ type: 'timestamptz' })
  convertedAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
