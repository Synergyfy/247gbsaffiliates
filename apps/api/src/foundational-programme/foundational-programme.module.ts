import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { UsersModule } from '../users/users.module';
import { FoundationalCentralClient } from './central-foundational.client';
import { FoundationalProgrammeService } from './foundational-programme.service';
import { FoundationalProgrammeController } from './foundational-programme.controller';

@Module({
  imports: [UsersModule, HttpModule, ConfigModule],
  controllers: [FoundationalProgrammeController],
  providers: [FoundationalCentralClient, FoundationalProgrammeService],
  exports: [FoundationalCentralClient, FoundationalProgrammeService],
})
export class FoundationalProgrammeModule {}
