import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import { toAuthUser, UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly users: UsersRepository) {}

  async getMe(id: string) {
    const account = await this.users.findAccount(id);
    if (!account) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND);
    }
    return ok({ user: toAuthUser(account) });
  }
}
