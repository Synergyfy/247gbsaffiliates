import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { UsersModule } from '../users/users.module';
import { TasksModule } from '../tasks/tasks.module';
import { BusinessProspect } from '../business-acquisition/entities/business-prospect.entity';
import { Task } from '../tasks/entities/task.entity';
import { MeetingTaskConversion } from './entities/meeting-task-conversion.entity';
import { MeetingsController } from './meetings.controller';
import { MeetingsService } from './meetings.service';
import { MeetingsCentralClient } from './central-meetings.client';

@Module({
  imports: [
    TypeOrmModule.forFeature([MeetingTaskConversion, BusinessProspect, Task]),
    UsersModule,
    TasksModule,
    HttpModule,
    ConfigModule,
  ],
  controllers: [MeetingsController],
  providers: [MeetingsService, MeetingsCentralClient],
  exports: [MeetingsService, MeetingsCentralClient],
})
export class MeetingsModule {}
