import { Module } from '@nestjs/common';
import { UsersRepository } from './users.repository';

/** Chỉ phần truy cập dữ liệu, để module khác dùng mà không kéo theo controller. */
@Module({ providers: [UsersRepository], exports: [UsersRepository] })
export class UsersDataModule {}
