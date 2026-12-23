import { Module } from '@nestjs/common';
import { UsersDataModule } from './users-data.module';
import { UserAdminController } from './user-admin.controller';
import { UserAdminService } from './user-admin.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [UsersDataModule],
  controllers: [UsersController, UserAdminController],
  providers: [UsersService, UserAdminService],
})
export class UsersModule {}
