import { Module } from '@nestjs/common';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { UsersDataModule } from './users-data.module';
import { UserAdminController } from './user-admin.controller';
import { UserAdminService } from './user-admin.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [UsersDataModule, BrokeragesModule],
  controllers: [UsersController, UserAdminController],
  providers: [UsersService, UserAdminService],
})
export class UsersModule {}
