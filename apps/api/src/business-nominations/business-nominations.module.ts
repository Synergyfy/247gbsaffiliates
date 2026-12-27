import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { FoundationalProgrammeModule } from '../foundational-programme/foundational-programme.module';
import { BusinessNominationsService } from './business-nominations.service';
import { BusinessNominationsController } from './business-nominations.controller';

@Module({
  imports: [UsersModule, FoundationalProgrammeModule],
  controllers: [BusinessNominationsController],
  providers: [BusinessNominationsService],
  exports: [BusinessNominationsService],
})
export class BusinessNominationsModule {}
