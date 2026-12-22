import { Module } from '@nestjs/common';
import { UsersDataModule } from './users-data.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [UsersDataModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
