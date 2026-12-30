import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CHANNEL_LIMITS, isStaff, parseText } from './channel-rules';
import { ChannelsService, postInclude } from './channels.service';

type Body = Record<string, unknown>;
const PERSON = { id: true, username: true, nickname: true, avatarUrl: true } as const;

/** Вкладки, коллекции, комментарии, голоса и избранное. Права проверяются теми же правилами, что и у ленты. */
@Injectable()
export class ChannelExtrasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly channels: ChannelsService,
  ) {}

  // ─── вкладки ───

  /** Список целиком: порядок - как прислан; пропавшие из него вкладки удаляются, их публикации остаются в ленте. */
  async saveSections(ref: string, userId: string, raw: unknown) {
    const { channel } = await this.channels.requireRole(ref, userId, ['OWNER']);
    this.channels.assertMayWrite(userId);
    const list = Array.isArray(raw) ? (raw as Body[]) : [];
    if (list.length > CHANNEL_LIMITS.sectionsPerChannel) throw new BadRequestException('sections_limit');
    const existing = new Set((await this.prisma.channelSection.findMany({ where: { channelId: channel.id } })).map((s) => s.id));
    const next = list.map((s, position) => ({
      id: typeof s?.id === 'string' && existing.has(s.id) ? s.id : null,
      data: { title: parseText(s?.title, 40, 'section_invalid', true), visible: s?.visible !== false, position },
    }));
    const kept = next.flatMap((s) => (s.id ? [s.id] : []));
    await this.prisma.$transaction([
      this.prisma.channelSection.deleteMany({ where: { channelId: channel.id, id: { notIn: kept } } }),
      ...next.map((s) =>
        s.id
          ? this.prisma.channelSection.update({ where: { id: s.id }, data: s.data })
          : this.prisma.channelSection.create({ data: { ...s.data, channelId: channel.id } }),
      ),
    ]);
    return { ok: true };
  }

  // ─── коллекции ───

  async collections(ref: string, userId: string, invite?: string) {
    const { channel, member } = await this.channels.visible(ref, userId, invite);
    const rows = await this.prisma.channelCollection.findMany({
      where: { channelId: channel.id },
      include: { items: { orderBy: { position: 'asc' }, include: { post: { include: { attachments: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    const tracks = rows.map((c) =>
      c.items.flatMap((item) => {
        const attachment = item.post.attachments.find((a) => a.assetId === item.assetId && a.type === 'audio');
        return attachment ? [{ item, attachment, locked: item.post.access === 'SUBSCRIBERS' && !member }] : [];
      }),
    );
    const assets = await this.channels.assetMap([
      ...rows.map((c) => c.coverAssetId),
      ...tracks.flat().flatMap((t) => [t.attachment.assetId, t.attachment.coverAssetId]),
    ]);
    return rows.map((c, i) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      coverAssetId: c.coverAssetId,
      coverUrl: this.channels.url(assets, c.coverAssetId, userId),
      tracks: tracks[i].map(({ item, attachment, locked }) => ({
        postId: item.postId,
        assetId: item.assetId,
        locked,
        title: locked ? '' : attachment.title,
        artist: locked ? '' : attachment.artist,
        url: locked ? null : this.channels.url(assets, attachment.assetId, userId),
        coverUrl: locked ? null : this.channels.url(assets, attachment.coverAssetId, userId),
        durationSec: assets.get(attachment.assetId)?.durationSec ?? 0,
      })),
    }));
  }

  /** Все аудио канала - из них собирают коллекцию. */
  async tracks(ref: string, userId: string) {
    const { channel } = await this.channels.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    const rows = await this.prisma.channelAttachment.findMany({
      where: { type: 'audio', post: { channelId: channel.id } },
      include: { post: { select: { createdAt: true } } },
      orderBy: { post: { createdAt: 'desc' } },
      take: 500,
    });
    return rows.map((a) => ({ postId: a.postId, assetId: a.assetId, title: a.title, artist: a.artist, createdAt: a.post.createdAt }));
  }

  async saveCollection(ref: string, userId: string, body: Body, id?: string) {
    const { channel } = await this.channels.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    this.channels.assertMayWrite(userId);
    const current = id ? await this.prisma.channelCollection.findFirst({ where: { id, channelId: channel.id } }) : null;
    if (id && !current) throw new NotFoundException('collection_not_found');
    if (!id && (await this.prisma.channelCollection.count({ where: { channelId: channel.id } })) >= CHANNEL_LIMITS.collectionsPerChannel) {
      throw new BadRequestException('collections_limit');
    }
    const wanted = Array.isArray(body.tracks) ? (body.tracks as Body[]) : [];
    if (wanted.length > CHANNEL_LIMITS.tracksPerCollection) throw new BadRequestException('tracks_limit');
    const audio = await this.prisma.channelAttachment.findMany({
      where: { type: 'audio', post: { channelId: channel.id } },
      select: { postId: true, assetId: true },
    });
    const known = new Set(audio.map((a) => `${a.postId}:${a.assetId}`));
    // чужие и уже удалённые треки молча отбрасываем
    const items = [...new Map(wanted.map((t) => [`${String(t?.postId)}:${String(t?.assetId)}`, t])).entries()]
      .filter(([key]) => known.has(key))
      .map(([, t], position) => ({ postId: t.postId as string, assetId: t.assetId as string, position }));
    const data = {
      title: parseText(body.title, 120, 'collection_invalid', true),
      description: parseText(body.description, 1000, 'collection_invalid'),
      coverAssetId: body.coverAssetId ? await this.channels.ownAsset(channel.id, body.coverAssetId, 'image') : null,
    };
    if (current) {
      await this.prisma.channelCollection.update({ where: { id: current.id }, data: { ...data, items: { deleteMany: {}, create: items } } });
      if (current.coverAssetId && current.coverAssetId !== data.coverAssetId) await this.channels.dropUnused([current.coverAssetId]);
    } else {
      await this.prisma.channelCollection.create({ data: { ...data, channelId: channel.id, items: { create: items } } });
    }
    return { ok: true };
  }

  async deleteCollection(ref: string, userId: string, id: string) {
    const { channel } = await this.channels.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    const current = await this.prisma.channelCollection.findFirst({ where: { id, channelId: channel.id } });
    if (!current) throw new NotFoundException('collection_not_found');
    await this.prisma.channelCollection.delete({ where: { id } });
    if (current.coverAssetId) await this.channels.dropUnused([current.coverAssetId]);
    return { ok: true };
  }

  // ─── комментарии ───

  /** Публикация, комментарии которой человек вправе читать. */
  private async commentable(postId: string, userId: string) {
    const post = await this.channels.readablePost(postId, userId);
    const channel = await this.prisma.channel.findUniqueOrThrow({ where: { id: post.channelId } });
    if (!channel.commentsEnabled || !post.commentsEnabled) throw new ForbiddenException('comments_off');
    return { post, member: await this.channels.memberOf(post.channelId, userId) };
  }

  /** Новые комментарии сверху вместе со всеми ответами на них. */
  async comments(postId: string, userId: string, cursor?: string) {
    const { member } = await this.commentable(postId, userId);
    const include = { author: { select: PERSON } };
    const rows = await this.prisma.channelComment.findMany({
      where: { postId, parentId: null },
      include: { ...include, replies: { include, orderBy: { createdAt: 'asc' as const } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: CHANNEL_LIMITS.commentPageSize + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, CHANNEL_LIMITS.commentPageSize);
    const view = (c: (typeof page)[number]['replies'][number]) => ({
      id: c.id,
      text: c.text,
      createdAt: c.createdAt,
      author: c.author,
      canDelete: c.authorId === userId || isStaff(member?.role),
    });
    return {
      nextCursor: rows.length > CHANNEL_LIMITS.commentPageSize ? page[page.length - 1].id : null,
      comments: page.map((c) => ({ ...view(c), replies: c.replies.map(view) })),
    };
  }

  async addComment(postId: string, userId: string, body: Body) {
    this.channels.assertMayWrite(userId);
    const { member } = await this.commentable(postId, userId);
    if (!member) throw new ForbiddenException('subscribers_only');
    const recent = await this.prisma.channelComment.count({ where: { authorId: userId, createdAt: { gt: new Date(Date.now() - 600_000) } } });
    if (recent >= CHANNEL_LIMITS.commentsPer10Min) throw new HttpException('too_many_comments', HttpStatus.TOO_MANY_REQUESTS);
    let parentId: string | null = null;
    if (typeof body.parentId === 'string' && body.parentId) {
      const parent = await this.prisma.channelComment.findFirst({ where: { id: body.parentId, postId } });
      if (!parent) throw new NotFoundException('comment_not_found');
      parentId = parent.parentId ?? parent.id;
    }
    await this.prisma.channelComment.create({ data: { postId, authorId: userId, parentId, text: parseText(body.text, 1000, 'comment_invalid', true) } });
    return { ok: true };
  }

  async deleteComment(commentId: string, userId: string) {
    const comment = await this.prisma.channelComment.findUnique({ where: { id: commentId }, include: { post: true } });
    if (!comment) throw new NotFoundException('comment_not_found');
    if (comment.authorId !== userId) await this.channels.requireRole(comment.post.channelId, userId, ['OWNER', 'ADMIN']);
    await this.prisma.channelComment.delete({ where: { id: commentId } });
    return { ok: true };
  }

  // ─── опросы ───

  /** Голос заменяет прежний; пустой список - отозвать. */
  async vote(postId: string, userId: string, raw: unknown) {
    this.channels.assertMayWrite(userId);
    const post = await this.channels.readablePost(postId, userId);
    if (!(await this.channels.memberOf(post.channelId, userId))) throw new ForbiddenException('subscribers_only');
    const poll = await this.prisma.channelPoll.findUnique({ where: { postId } });
    if (!poll) throw new NotFoundException('poll_not_found');
    const options = [...new Set((Array.isArray(raw) ? raw : []).filter((o): o is number => Number.isInteger(o) && o >= 0 && o < poll.options.length))];
    if (!poll.multiple && options.length > 1) throw new BadRequestException('poll_invalid');
    await this.prisma.$transaction([
      this.prisma.channelPollVote.deleteMany({ where: { pollId: poll.id, userId } }),
      this.prisma.channelPollVote.createMany({ data: options.map((option) => ({ pollId: poll.id, userId, option })) }),
    ]);
    return { ok: true };
  }

  // ─── избранное ───

  async save(postId: string, userId: string, saved: unknown) {
    if (saved === true) {
      await this.channels.readablePost(postId, userId);
      await this.prisma.channelPostSave.createMany({ data: [{ userId, postId }], skipDuplicates: true });
    } else {
      await this.prisma.channelPostSave.deleteMany({ where: { userId, postId } });
    }
    return { ok: true };
  }

  /** Сохранённое из всех каналов. Закрывшиеся для человека каналы и публикации не показываем. */
  async saved(userId: string) {
    const rows = await this.prisma.channelPostSave.findMany({
      where: { userId, post: { channel: { OR: [{ isPublic: true }, { members: { some: { userId } } }] } } },
      include: { post: { include: { ...postInclude(userId), channel: { include: { members: { where: { userId } } } } } } },
      orderBy: { createdAt: 'desc' },
      take: CHANNEL_LIMITS.savedPageSize,
    });
    const posts = rows.map((r) => r.post);
    const by = new Map(posts.map((p) => [p.id, p.channel]));
    const views = await this.channels.present(
      posts,
      userId,
      (p) => by.get(p.id)?.members[0],
      (p) => by.get(p.id)?.commentsEnabled ?? false,
    );
    return views.map((v) => {
      const channel = by.get(v.id)!;
      return { post: v, channel: { id: channel.id, username: channel.username, title: channel.title, accent: channel.accent } };
    });
  }

  // ─── предпросмотр ссылки ───

  /** Только открытые каналы и только то, что и так видно в поиске: для карточки Open Graph. */
  async publicCard(username: string) {
    const channel = await this.prisma.channel.findFirst({ where: { username: username.toLowerCase(), isPublic: true } });
    if (!channel) throw new NotFoundException('channel_not_found');
    const cover = channel.coverAssetId
      ? await this.prisma.channelAsset.findFirst({ where: { id: channel.coverAssetId, ready: true, deliveryType: 'upload' } })
      : null;
    return { username: channel.username, title: channel.title, description: channel.description, accent: channel.accent, coverUrl: cover?.url ?? null };
  }
}
