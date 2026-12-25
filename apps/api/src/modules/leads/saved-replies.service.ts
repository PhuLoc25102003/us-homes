import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, MAX_SAVED_REPLIES, type CreateSavedReplyInput } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import { SavedRepliesRepository } from './saved-replies.repository';

/** Câu trả lời mà mỗi nhân viên tự lưu để dùng lại. */
@Injectable()
export class SavedRepliesService {
  constructor(private readonly replies: SavedRepliesRepository) {}

  async list(userId: string) {
    return ok(await this.replies.list(userId, MAX_SAVED_REPLIES));
  }

  /** Lưu lại câu đã có thì trả câu cũ, không thêm dòng trùng. */
  async create({ text }: CreateSavedReplyInput, userId: string) {
    const existing = await this.replies.find(userId, text);
    if (existing) return ok(existing);
    if ((await this.replies.count(userId)) >= MAX_SAVED_REPLIES) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        `You can save up to ${MAX_SAVED_REPLIES} texts`,
        HttpStatus.CONFLICT,
      );
    }
    return ok(await this.replies.create(userId, text));
  }

  async remove(id: string, userId: string): Promise<void> {
    if (!(await this.replies.remove(id, userId))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Saved text not found', HttpStatus.NOT_FOUND);
    }
  }
}
