import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CHANNEL_LIMITS, parseText } from './channel-rules';

type PollInput = { question: string; options: string[]; multiple: boolean };
type PollRow = PollInput & { id: string; votes: { userId: string; option: number }[] };

/** Опрос внутри публикации. Голоса анонимны: наружу уходят только счётчики. */
@Injectable()
export class ChannelPollService {
  constructor(private readonly prisma: PrismaService) {}

  parse(raw: unknown): PollInput | null {
    if (!raw || typeof raw !== 'object') return null;
    const v = raw as Record<string, unknown>;
    const options = (Array.isArray(v.options) ? v.options : []).map((o) => parseText(o, 100, 'poll_invalid')).filter(Boolean);
    if (options.length < 2 || options.length > CHANNEL_LIMITS.pollOptions) throw new BadRequestException('poll_invalid');
    return { question: parseText(v.question, 200, 'poll_invalid', true), options, multiple: v.multiple === true };
  }

  /** Замена опроса при редактировании. После первого голоса варианты не меняются: голоса потеряли бы смысл. */
  async replace(postId: string, current: PollRow | null, next: PollInput | null) {
    if (!next) {
      await this.prisma.channelPoll.deleteMany({ where: { postId } });
      return;
    }
    if (current?.votes.length) {
      const same = current.multiple === next.multiple && current.options.join('\n') === next.options.join('\n');
      if (!same) throw new BadRequestException('poll_locked');
    }
    await this.prisma.channelPoll.upsert({ where: { postId }, create: { postId, ...next }, update: next });
  }

  /** Итоги видны проголосовавшему и команде канала. */
  present(poll: PollRow, userId: string, staff: boolean) {
    const mine = poll.votes.filter((v) => v.userId === userId).map((v) => v.option);
    const show = staff || mine.length > 0;
    return {
      question: poll.question,
      options: poll.options,
      multiple: poll.multiple,
      mine,
      voters: new Set(poll.votes.map((v) => v.userId)).size,
      counts: show ? poll.options.map((_, i) => poll.votes.filter((v) => v.option === i).length) : null,
      locked: poll.votes.length > 0,
    };
  }
}
