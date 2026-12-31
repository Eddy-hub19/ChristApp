import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Channel, ChannelAsset, ChannelMember, Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { ChatGateway } from 'src/chat/chat.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { PushService } from 'src/push/push.service';
import { restrictions } from 'src/restrictions/restriction-registry';
import { ChannelMediaService } from './channel-media.service';
import {
  CHANNEL_LIMITS,
  isStaff,
  isUploadKind,
  parseAccent,
  parseDesign,
  parseAccess,
  parseText,
  parseUsername,
  REACTION_EMOJI,
  Role,
  SLIDER_SIZES,
} from './channel-rules';
import { ChannelPollService } from './channel-poll';
import { parseSong, searchable, SONG_LIMITS } from './channel-song';

type Body = Record<string, unknown>;
const PERSON = { id: true, username: true, nickname: true, avatarUrl: true } as const;
const PUSH_GAP_MS = 3600_000;
const EXPLORE_PAGE = 30;

@Injectable()
export class ChannelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: ChannelMediaService,
    private readonly chat: ChatGateway,
    private readonly push: PushService,
    private readonly polls: ChannelPollService,
  ) {}

  // ─── доступ ───

  assertMayWrite(userId: string) {
    if (restrictions.has(userId, 'ban') || restrictions.has(userId, 'chat_mute')) throw new ForbiddenException('restricted');
  }

  async find(ref: string) {
    const channel = await this.prisma.channel.findFirst({ where: { OR: [{ id: ref }, { username: ref.toLowerCase() }] } });
    if (!channel) throw new NotFoundException('channel_not_found');
    return channel;
  }

  memberOf(channelId: string, userId: string) {
    return this.prisma.channelMember.findUnique({ where: { channelId_userId: { channelId, userId } } });
  }

  /** Канал, который человек вправе видеть. Чужой приватный неотличим от несуществующего. */
  async visible(ref: string, userId: string, invite?: string) {
    const channel = await this.find(ref);
    const member = await this.memberOf(channel.id, userId);
    if (!channel.isPublic && !member && invite !== channel.inviteToken) throw new NotFoundException('channel_not_found');
    return { channel, member };
  }

  async requireRole(ref: string, userId: string, roles: Role[]) {
    const channel = await this.find(ref);
    const member = await this.memberOf(channel.id, userId);
    if (!member || !roles.includes(member.role as Role)) throw new ForbiddenException('channel_forbidden');
    return { channel, member };
  }

  // ─── каналы ───

  async assetMap(ids: (string | null | undefined)[]) {
    const list = ids.filter((v): v is string => Boolean(v));
    if (!list.length) return new Map<string, ChannelAsset>();
    const rows = await this.prisma.channelAsset.findMany({ where: { id: { in: list }, ready: true } });
    return new Map(rows.map((a) => [a.id, a]));
  }

  url(assets: Map<string, ChannelAsset>, id: string | null | undefined, viewerId: string) {
    const asset = id ? assets.get(id) : undefined;
    return asset ? this.media.urlFor(asset, viewerId) : null;
  }

  private async summaries(rows: (Channel & { members: ChannelMember[] })[], userId: string) {
    const assets = await this.assetMap(rows.flatMap((c) => [c.avatarAssetId]));
    return rows.map((c) => {
      const me = c.members[0];
      return {
        id: c.id,
        username: c.username,
        title: c.title,
        description: c.description,
        accent: c.accent,
        isPublic: c.isPublic,
        subscribers: c.subscribersCount,
        avatarUrl: this.url(assets, c.avatarAssetId, userId),
        role: me?.role ?? null,
        lastPostAt: c.lastPostAt,
        unread: Boolean(me && c.lastPostAt && c.lastPostAt > me.lastSeenAt),
      };
    });
  }

  async mine(userId: string) {
    const rows = await this.prisma.channel.findMany({
      where: { members: { some: { userId } } },
      include: { members: { where: { userId } } },
      orderBy: [{ lastPostAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 200,
    });
    return this.summaries(rows, userId);
  }

  async search(userId: string, query: unknown) {
    const q = typeof query === 'string' ? query.trim().slice(0, 60) : '';
    const rows = await this.prisma.channel.findMany({
      where: {
        isPublic: true,
        ...(q
          ? { OR: [{ title: { contains: q, mode: 'insensitive' as const } }, { username: { contains: q.toLowerCase().replace(/^@/, '') } }] }
          : {}),
      },
      include: { members: { where: { userId } } },
      orderBy: [{ subscribersCount: 'desc' }, { createdAt: 'desc' }],
      take: 30,
    });
    return this.summaries(rows, userId);
  }

  /** Витрина: все открытые каналы приложения (постранично) и подборка тех, на которые человек ещё не подписан. */
  async explore(userId: string, page: unknown) {
    const n = Math.max(1, Math.floor(Number(page)) || 1);
    const include = { members: { where: { userId } } };
    const [recommended, rows] = await Promise.all([
      n === 1
        ? this.prisma.channel.findMany({
            where: { isPublic: true, members: { none: { userId } } },
            include,
            orderBy: [{ subscribersCount: 'desc' }, { lastPostAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
            take: 5,
          })
        : [],
      this.prisma.channel.findMany({
        where: { isPublic: true },
        include,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (n - 1) * EXPLORE_PAGE,
        take: EXPLORE_PAGE + 1,
      }),
    ]);
    return {
      recommended: await this.summaries(recommended, userId),
      channels: await this.summaries(rows.slice(0, EXPLORE_PAGE), userId),
      nextPage: rows.length > EXPLORE_PAGE ? n + 1 : null,
    };
  }

  async create(userId: string, body: Body) {
    this.assertMayWrite(userId);
    const owned = await this.prisma.channel.count({ where: { ownerId: userId } });
    if (owned >= CHANNEL_LIMITS.channelsPerUser) throw new BadRequestException('channels_limit');
    try {
      const channel = await this.prisma.channel.create({
        data: {
          username: parseUsername(body.username),
          title: parseText(body.title, 80, 'title_invalid', true),
          description: parseText(body.description, 1000, 'description_invalid'),
          accent: body.accent === undefined ? undefined : parseAccent(body.accent),
          isPublic: body.isPublic !== false,
          inviteToken: newToken(),
          ownerId: userId,
          subscribersCount: 1,
          members: { create: { userId, role: 'OWNER' } },
        },
      });
      return { username: channel.username, id: channel.id };
    } catch (e) {
      throw uniqueToConflict(e);
    }
  }

  async get(ref: string, userId: string, invite?: string) {
    const { channel, member } = await this.visible(ref, userId, invite);
    const cards = channel.sliderEnabled || isStaff(member?.role)
      ? await this.prisma.channelCard.findMany({ where: { channelId: channel.id }, orderBy: { position: 'asc' } })
      : [];
    const design = parseDesign(channel.design);
    const [sections, collections, songs] = await Promise.all([
      this.prisma.channelSection.findMany({ where: { channelId: channel.id }, orderBy: { position: 'asc' } }),
      this.prisma.channelCollection.count({ where: { channelId: channel.id } }),
      this.prisma.channelSong.count({ where: { post: { channelId: channel.id } } }),
    ]);
    const assets = await this.assetMap([channel.avatarAssetId, channel.coverAssetId, design.imageAssetId, ...cards.flatMap((c) => [c.imageAssetId, c.audioAssetId])]);
    return {
      id: channel.id,
      username: channel.username,
      title: channel.title,
      description: channel.description,
      accent: channel.accent,
      isPublic: channel.isPublic,
      sliderEnabled: channel.sliderEnabled,
      sliderSize: channel.sliderSize,
      sliderAuto: channel.sliderAuto,
      commentsEnabled: channel.commentsEnabled,
      design: { ...design, imageUrl: this.url(assets, design.imageAssetId, userId) },
      // эффекты сохраняются и после окончания VIP, но показываются только пока он у владельца есть
      effectsActive: await this.isVip(channel.ownerId),
      // скрытые вкладки видят только владелец и администраторы
      sections: sections.filter((s) => s.visible || isStaff(member?.role)).map((s) => ({ id: s.id, title: s.title, visible: s.visible })),
      collections,
      songs,
      subscribers: channel.subscribersCount,
      avatarUrl: this.url(assets, channel.avatarAssetId, userId),
      coverUrl: this.url(assets, channel.coverAssetId, userId),
      role: member?.role ?? null,
      notify: member?.notify ?? false,
      inviteToken: isStaff(member?.role) && !channel.isPublic ? channel.inviteToken : null,
      cards: cards.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        text: c.text,
        postId: c.postId,
        imageUrl: this.url(assets, c.imageAssetId, userId),
        audioUrl: this.url(assets, c.audioAssetId, userId),
        audioTitle: c.audioTitle,
        imageAssetId: c.imageAssetId,
        audioAssetId: c.audioAssetId,
        wide: c.wide,
      })),
    };
  }

  private async isVip(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { isVip: true } });
    return user?.isVip === true;
  }

  async update(ref: string, userId: string, body: Body) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER']);
    this.assertMayWrite(userId);
    const data: Prisma.ChannelUpdateInput = {};
    if (body.title !== undefined) data.title = parseText(body.title, 80, 'title_invalid', true);
    if (body.description !== undefined) data.description = parseText(body.description, 1000, 'description_invalid');
    if (body.username !== undefined) data.username = parseUsername(body.username);
    if (body.accent !== undefined) data.accent = parseAccent(body.accent);
    if (body.sliderEnabled !== undefined) data.sliderEnabled = body.sliderEnabled === true;
    if (body.isPublic !== undefined) data.isPublic = body.isPublic === true;
    if (body.resetInvite === true) data.inviteToken = newToken();
    if (body.sliderAuto !== undefined) data.sliderAuto = body.sliderAuto === true;
    if (body.sliderSize !== undefined) data.sliderSize = SLIDER_SIZES.find((size) => size === body.sliderSize) ?? 'medium';
    if (body.commentsEnabled !== undefined) data.commentsEnabled = body.commentsEnabled === true;
    const dropped: string[] = [];
    if (body.design !== undefined) {
      // null - сброс к стандартному виду
      const next = parseDesign(body.design);
      if (next.imageAssetId) await this.ownAsset(channel.id, next.imageAssetId, 'image');
      const before = parseDesign(channel.design);
      // без VIP эффекты можно только убрать
      if (next.effects.length && !(await this.isVip(userId))) next.effects = before.effects;
      const previous = before.imageAssetId;
      if (previous && previous !== next.imageAssetId) dropped.push(previous);
      data.design = next;
    }
    for (const field of ['avatarAssetId', 'coverAssetId'] as const) {
      if (body[field] === undefined) continue;
      const next = body[field] === null ? null : await this.ownAsset(channel.id, body[field], 'image');
      if (channel[field] && channel[field] !== next) dropped.push(channel[field]);
      data[field] = next;
    }
    try {
      const updated = await this.prisma.channel.update({ where: { id: channel.id }, data });
      await this.dropUnused(dropped);
      if (updated.isPublic !== channel.isPublic) await this.reprotect(updated);
      return { username: updated.username };
    } catch (e) {
      throw uniqueToConflict(e);
    }
  }

  /** Смена приватности канала: файлы публикаций и карточек закрываются или открываются. */
  private async reprotect(channel: Channel) {
    const [posts, cards] = await Promise.all([
      this.prisma.channelPost.findMany({ where: { channelId: channel.id }, include: { attachments: true } }),
      this.prisma.channelCard.findMany({ where: { channelId: channel.id } }),
    ]);
    const ids = (access: string) =>
      posts.filter((p) => p.access === access).flatMap((p) => p.attachments.flatMap((a) => [a.assetId, a.coverAssetId ?? '']));
    const open = [...ids('PUBLIC'), ...cards.flatMap((c) => [c.imageAssetId ?? '', c.audioAssetId ?? ''])];
    await this.media.setProtected(open, !channel.isPublic);
  }

  async remove(ref: string, userId: string) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER']);
    await this.purge(channel.id);
    return { ok: true };
  }

  /** Удаление канала со всеми файлами (владелец или модератор). */
  async purge(channelId: string) {
    await this.media.destroy(await this.prisma.channelAsset.findMany({ where: { channelId } }));
    await this.prisma.channel.deleteMany({ where: { id: channelId } });
  }

  // ─── подписка и участники ───

  private async recount(channelId: string) {
    const count = await this.prisma.channelMember.count({ where: { channelId } });
    await this.prisma.channel.update({ where: { id: channelId }, data: { subscribersCount: count } });
    return count;
  }

  async subscribe(ref: string, userId: string, invite?: unknown) {
    const { channel } = await this.visible(ref, userId, typeof invite === 'string' ? invite : undefined);
    await this.prisma.channelMember.upsert({
      where: { channelId_userId: { channelId: channel.id, userId } },
      create: { channelId: channel.id, userId },
      update: {},
    });
    return { subscribers: await this.recount(channel.id) };
  }

  async unsubscribe(ref: string, userId: string) {
    const channel = await this.find(ref);
    if (channel.ownerId === userId) throw new BadRequestException('owner_cannot_leave');
    await this.prisma.channelMember.deleteMany({ where: { channelId: channel.id, userId } });
    return { subscribers: await this.recount(channel.id) };
  }

  async setNotify(ref: string, userId: string, notify: unknown) {
    const channel = await this.find(ref);
    await this.prisma.channelMember.updateMany({ where: { channelId: channel.id, userId }, data: { notify: notify === true } });
    return { ok: true };
  }

  async markSeen(ref: string, userId: string) {
    const channel = await this.find(ref);
    await this.prisma.channelMember.updateMany({ where: { channelId: channel.id, userId }, data: { lastSeenAt: new Date() } });
    return { ok: true };
  }

  /** Список подписчиков видят только владелец и администраторы. */
  async members(ref: string, userId: string, page: number) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    const rows = await this.prisma.channelMember.findMany({
      where: { channelId: channel.id },
      include: { user: { select: PERSON } },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      skip: (page - 1) * 50,
      take: 50,
    });
    return rows.map((m) => ({ ...m.user, role: m.role }));
  }

  async setRole(ref: string, userId: string, targetId: string, role: unknown) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER']);
    if (targetId === channel.ownerId) throw new BadRequestException('owner_role_fixed');
    const next: Role = role === 'ADMIN' ? 'ADMIN' : 'SUBSCRIBER';
    if (next === 'ADMIN') {
      const admins = await this.prisma.channelMember.count({ where: { channelId: channel.id, role: 'ADMIN' } });
      if (admins >= CHANNEL_LIMITS.adminsPerChannel) throw new BadRequestException('admins_limit');
    }
    await this.prisma.channelMember.updateMany({ where: { channelId: channel.id, userId: targetId }, data: { role: next } });
    return { ok: true };
  }

  async removeMember(ref: string, userId: string, targetId: string) {
    const { channel, member } = await this.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    const target = await this.memberOf(channel.id, targetId);
    // администратор не трогает владельца и других администраторов
    if (!target || target.role === 'OWNER' || (member.role === 'ADMIN' && target.role === 'ADMIN')) {
      throw new ForbiddenException('channel_forbidden');
    }
    await this.prisma.channelMember.delete({ where: { channelId_userId: { channelId: channel.id, userId: targetId } } });
    return { subscribers: await this.recount(channel.id) };
  }

  // ─── загрузки ───

  async signUpload(ref: string, userId: string, body: Body) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    this.assertMayWrite(userId);
    if (!isUploadKind(body.kind)) throw new BadRequestException('kind_invalid');
    // оформление канала всегда открыто: его видно в поиске и на приглашении
    const decor = body.kind === 'avatar' || body.kind === 'cover' || body.purpose === 'decor';
    const closed = !decor && (!channel.isPublic || parseAccess(body.access) === 'SUBSCRIBERS');
    return this.media.sign(channel.id, userId, body.kind, closed);
  }

  async ownAsset(channelId: string, id: unknown, resourceType: 'image' | 'audio') {
    const asset = typeof id === 'string' ? await this.prisma.channelAsset.findUnique({ where: { id } }) : null;
    const wanted = resourceType === 'audio' ? 'video' : 'image';
    if (!asset || asset.channelId !== channelId || !asset.ready || asset.resourceType !== wanted) {
      throw new BadRequestException('asset_invalid');
    }
    return asset.id;
  }

  // ─── публикации ───

  private async parseAttachments(channelId: string, raw: unknown) {
    const list = Array.isArray(raw) ? (raw as Body[]) : [];
    if (list.length > CHANNEL_LIMITS.attachmentsPerPost) throw new BadRequestException('attachments_limit');
    return Promise.all(
      list.map(async (a, position) => {
        const type = a?.type === 'audio' ? 'audio' : 'image';
        return {
          type,
          position,
          assetId: await this.ownAsset(channelId, a?.assetId, type),
          title: parseText(a?.title, 160, 'attachment_invalid'),
          artist: parseText(a?.artist, 160, 'attachment_invalid'),
          description: parseText(a?.description, 1000, 'attachment_invalid'),
          coverAssetId: a?.coverAssetId ? await this.ownAsset(channelId, a.coverAssetId, 'image') : null,
        };
      }),
    );
  }

  async feed(ref: string, userId: string, cursor?: string, invite?: string, postId?: string, sectionId?: string) {
    const { channel, member } = await this.visible(ref, userId, invite);
    const include = postInclude(userId);
    const where: Prisma.ChannelPostWhereInput = { channelId: channel.id, ...(sectionId ? { sectionId } : {}) };
    const rows = postId
      ? await this.prisma.channelPost.findMany({ where: { ...where, id: postId }, include })
      : await this.prisma.channelPost.findMany({
          where: { ...where, pinnedAt: null },
          include,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: CHANNEL_LIMITS.pageSize + 1,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
    const page = rows.slice(0, CHANNEL_LIMITS.pageSize);
    const pinned = !cursor && !postId
      ? await this.prisma.channelPost.findMany({ where: { ...where, pinnedAt: { not: null } }, include, orderBy: { pinnedAt: 'desc' } })
      : [];
    const all = [...pinned, ...page];
    return {
      nextCursor: rows.length > CHANNEL_LIMITS.pageSize ? page[page.length - 1].id : null,
      posts: await this.present(all, userId, () => member, () => channel.commentsEnabled),
    };
  }

  /** Публикации в виде для клиента. Членство и комментарии - по каналу каждой (в избранном каналы разные). */
  async present(rows: PostRow[], userId: string, memberOf: (p: PostRow) => ChannelMember | null | undefined, commentsOf: (p: PostRow) => boolean) {
    const assets = await this.assetMap(rows.flatMap((p) => p.attachments.flatMap((a) => [a.assetId, a.coverAssetId])));
    return rows.map((p) => {
      const member = memberOf(p);
      const locked = p.access === 'SUBSCRIBERS' && !member;
      const counts = new Map<string, number>();
      for (const r of p.reactions) counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
      return {
        id: p.id,
        createdAt: p.createdAt,
        editedAt: p.editedAt,
        pinned: Boolean(p.pinnedAt),
        access: p.access,
        locked,
        views: p.views,
        sectionId: p.sectionId,
        saved: p.saves.length > 0,
        comments: p.commentsEnabled && commentsOf(p) ? p._count.comments : null,
        commentsEnabled: p.commentsEnabled,
        poll: locked || !p.poll ? null : this.polls.present(p.poll, userId, isStaff(member?.role)),
        song: locked || !p.song ? null : presentSong(p.song),
        // не подписчику закрытая публикация не отдаётся вовсе: ни текста, ни ссылок
        text: locked ? '' : p.text,
        attachments: locked
          ? []
          : p.attachments.map((a) => ({
              type: a.type,
              assetId: a.assetId,
              coverAssetId: a.coverAssetId,
              title: a.title,
              artist: a.artist,
              description: a.description,
              url: this.url(assets, a.assetId, userId),
              coverUrl: this.url(assets, a.coverAssetId, userId),
              durationSec: assets.get(a.assetId)?.durationSec ?? 0,
            })),
        reactions: [...counts].map(([emoji, count]) => ({
          emoji,
          count,
          mine: p.reactions.some((r) => r.userId === userId && r.emoji === emoji),
        })),
      };
    });
  }

  private async ownSection(channelId: string, raw: unknown) {
    if (!raw) return null;
    const section = typeof raw === 'string' ? await this.prisma.channelSection.findFirst({ where: { id: raw, channelId } }) : null;
    if (!section) throw new BadRequestException('section_invalid');
    return section.id;
  }

  async createPost(ref: string, userId: string, body: Body) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER', 'ADMIN']);
    this.assertMayWrite(userId);
    const today = await this.prisma.channelPost.count({ where: { channelId: channel.id, createdAt: { gt: new Date(Date.now() - 86_400_000) } } });
    if (today >= CHANNEL_LIMITS.postsPerDay) throw new HttpException('posts_limit', HttpStatus.TOO_MANY_REQUESTS);
    const text = parseText(body.text, 8000, 'text_invalid');
    const attachments = await this.parseAttachments(channel.id, body.attachments);
    const poll = this.polls.parse(body.poll);
    const song = parseSong(body.song);
    if (!text && !attachments.length && !poll && !song) throw new BadRequestException('post_empty');
    const sectionId = await this.ownSection(channel.id, body.sectionId);
    const access = parseAccess(body.access);
    await this.media.setProtected(assetIdsOf(attachments), !channel.isPublic || access === 'SUBSCRIBERS');
    const post = await this.prisma.channelPost.create({
      data: {
        channelId: channel.id,
        authorId: userId,
        text,
        access,
        sectionId,
        commentsEnabled: body.commentsEnabled !== false,
        attachments: { create: attachments },
        ...(poll ? { poll: { create: poll } } : {}),
        ...(song ? { song: { create: song } } : {}),
      },
    });
    await this.prisma.channel.update({ where: { id: channel.id }, data: { lastPostAt: post.createdAt } });
    await this.prisma.channelMember.updateMany({ where: { channelId: channel.id, userId }, data: { lastSeenAt: post.createdAt } });
    void this.announce(channel, userId, song ? `🎵 ${song.title}` : text || attachments.find((a) => a.title)?.title || poll?.question || '', access);
    return { id: post.id };
  }

  /** Подписчикам: живое обновление списка по сокету и пуш тем, кто не отключил (не чаще раза в час на канал). */
  private async announce(channel: Channel, authorId: string, text: string, access: string) {
    const members = await this.prisma.channelMember.findMany({
      where: { channelId: channel.id, userId: { not: authorId } },
      select: { userId: true, notify: true },
    });
    this.chat.notifyUsers(members.map((m) => m.userId), 'channel:post', { channelId: channel.id });
    if (channel.lastPushAt && Date.now() - channel.lastPushAt.getTime() < PUSH_GAP_MS) return;
    await this.prisma.channel.update({ where: { id: channel.id }, data: { lastPushAt: new Date() } });
    await this.push.sendChannelPush(
      members.filter((m) => m.notify).map((m) => m.userId),
      {
        channelId: channel.id,
        title: channel.title,
        // закрытый материал не показываем на заблокированном экране
        body: access === 'SUBSCRIBERS' || !channel.isPublic ? '🔔' : text.slice(0, 120) || '🔔',
        targetUrl: `/channels/${channel.username}`,
      },
    );
  }

  async postFor(postId: string, userId: string, roles: Role[]) {
    const post = await this.prisma.channelPost.findUnique({ where: { id: postId }, include: { attachments: true, channel: true, song: { select: { postId: true } }, poll: { include: { votes: { take: 1 } } } } });
    if (!post) throw new NotFoundException('post_not_found');
    await this.requireRole(post.channelId, userId, roles);
    return post;
  }

  async updatePost(postId: string, userId: string, body: Body) {
    const post = await this.postFor(postId, userId, ['OWNER', 'ADMIN']);
    this.assertMayWrite(userId);
    const text = body.text === undefined ? post.text : parseText(body.text, 8000, 'text_invalid');
    const access = body.access === undefined ? (post.access as 'PUBLIC' | 'SUBSCRIBERS') : parseAccess(body.access);
    const attachments = body.attachments === undefined ? null : await this.parseAttachments(post.channelId, body.attachments);
    const poll = body.poll === undefined ? undefined : this.polls.parse(body.poll);
    const keepsPoll = poll === undefined ? Boolean(post.poll) : Boolean(poll);
    const song = body.song === undefined ? undefined : parseSong(body.song);
    const keepsSong = song === undefined ? Boolean(post.song) : Boolean(song);
    if (!text && !(attachments ?? post.attachments).length && !keepsPoll && !keepsSong) throw new BadRequestException('post_empty');
    const sectionId = body.sectionId === undefined ? post.sectionId : await this.ownSection(post.channelId, body.sectionId);
    await this.media.setProtected(assetIdsOf(attachments ?? post.attachments), !post.channel.isPublic || access === 'SUBSCRIBERS');
    await this.prisma.channelPost.update({
      where: { id: postId },
      data: {
        text,
        access,
        editedAt: new Date(),
        sectionId,
        ...(body.commentsEnabled === undefined ? {} : { commentsEnabled: body.commentsEnabled === true }),
        ...(attachments ? { attachments: { deleteMany: {}, create: attachments } } : {}),
      },
    });
    if (song) await this.prisma.channelSong.upsert({ where: { postId }, create: { postId, ...song }, update: song });
    else if (song === null) await this.prisma.channelSong.deleteMany({ where: { postId } });
    if (poll !== undefined) await this.polls.replace(post.id, post.poll, poll);
    if (attachments) {
      const kept = new Set(assetIdsOf(attachments));
      await this.dropUnused(assetIdsOf(post.attachments).filter((id) => !kept.has(id)));
    }
    return { ok: true };
  }

  async deletePost(postId: string, userId: string) {
    const post = await this.postFor(postId, userId, ['OWNER', 'ADMIN']);
    await this.purgePost(post.id, assetIdsOf(post.attachments));
    return { ok: true };
  }

  async purgePost(postId: string, assetIds?: string[]) {
    const ids = assetIds ?? assetIdsOf(await this.prisma.channelAttachment.findMany({ where: { postId } }));
    await this.prisma.channelPost.deleteMany({ where: { id: postId } });
    await this.dropUnused(ids);
  }

  /** Файл удаляется, только если на него не ссылаются другие публикации и карточки. */
  async dropUnused(ids: string[]) {
    if (!ids.length) return;
    const [attached, cards, collections, channels] = await Promise.all([
      this.prisma.channelAttachment.findMany({ where: { OR: [{ assetId: { in: ids } }, { coverAssetId: { in: ids } }] } }),
      this.prisma.channelCard.findMany({ where: { OR: [{ imageAssetId: { in: ids } }, { audioAssetId: { in: ids } }] } }),
      this.prisma.channelCollection.findMany({ where: { coverAssetId: { in: ids } }, select: { coverAssetId: true } }),
      this.prisma.channel.findMany({ where: { assets: { some: { id: { in: ids } } } }, select: { avatarAssetId: true, coverAssetId: true, design: true } }),
    ]);
    const used = new Set([
      ...assetIdsOf(attached),
      ...cards.flatMap((c) => [c.imageAssetId, c.audioAssetId]),
      ...collections.map((c) => c.coverAssetId),
      ...channels.flatMap((c) => [c.avatarAssetId, c.coverAssetId, parseDesign(c.design).imageAssetId]),
    ]);
    await this.media.destroy(await this.prisma.channelAsset.findMany({ where: { id: { in: ids.filter((id) => !used.has(id)) } } }));
  }

  async pin(postId: string, userId: string, pinned: unknown) {
    await this.postFor(postId, userId, ['OWNER', 'ADMIN']);
    await this.prisma.channelPost.update({ where: { id: postId }, data: { pinnedAt: pinned === true ? new Date() : null } });
    return { ok: true };
  }

  async readablePost(postId: string, userId: string) {
    const post = await this.prisma.channelPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('post_not_found');
    const { member } = await this.visible(post.channelId, userId);
    if (post.access === 'SUBSCRIBERS' && !member) throw new ForbiddenException('subscribers_only');
    return post;
  }

  async react(postId: string, userId: string, emoji: unknown) {
    this.assertMayWrite(userId);
    if (!(REACTION_EMOJI as readonly string[]).includes(emoji as string)) throw new BadRequestException('emoji_invalid');
    await this.readablePost(postId, userId);
    const key = { postId, userId, emoji: emoji as string };
    const removed = await this.prisma.channelPostReaction.deleteMany({ where: key });
    if (!removed.count) await this.prisma.channelPostReaction.createMany({ data: [key], skipDuplicates: true });
    return { mine: !removed.count };
  }

  /** Кто поставил реакции: видит только владелец канала. */
  async reactors(postId: string, userId: string) {
    await this.postFor(postId, userId, ['OWNER']);
    const rows = await this.prisma.channelPostReaction.findMany({ where: { postId }, take: 1000 });
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: PERSON });
    return users.map((user) => ({ ...user, emojis: rows.filter((r) => r.userId === user.id).map((r) => r.emoji) }));
  }

  /** Просмотр считается один раз на человека. */
  async view(userId: string, raw: unknown) {
    const ids = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string').slice(0, 30) : [];
    for (const postId of ids) {
      const post = await this.readablePost(postId, userId).catch(() => null);
      if (!post) continue;
      const added = await this.prisma.channelPostView.createMany({ data: [{ postId, userId }], skipDuplicates: true });
      if (added.count) await this.prisma.channelPost.update({ where: { id: postId }, data: { views: { increment: 1 } } });
    }
    return { ok: true };
  }

  // ─── песенник ───

  /** Песни канала без текстов: поиск по названию, исполнителю и словам. Закрытые видят только подписчики. */
  async songs(ref: string, userId: string, query?: unknown, sort?: unknown, invite?: string) {
    const { channel, member } = await this.visible(ref, userId, invite);
    const q = typeof query === 'string' ? searchable(query).slice(0, 80) : '';
    const rows = await this.prisma.channelSong.findMany({
      where: {
        post: { channelId: channel.id, ...(member ? {} : { access: 'PUBLIC' }) },
        ...(q ? { searchText: { contains: q } } : {}),
      },
      select: {
        postId: true,
        title: true,
        artist: true,
        album: true,
        songKey: true,
        bpm: true,
        post: {
          select: {
            attachments: { orderBy: { position: 'asc' } },
            saves: { where: { userId } },
            collected: { select: { collection: { select: { title: true } } } },
          },
        },
      },
      orderBy: sort === 'title' ? { title: 'asc' } : sort === 'artist' ? [{ artist: 'asc' }, { title: 'asc' }] : { post: { createdAt: 'desc' } },
      take: SONG_LIMITS.songsPerList,
    });
    const assets = await this.assetMap(rows.flatMap((r) => r.post.attachments.flatMap((a) => [a.assetId, a.coverAssetId])));
    return rows.map(({ post, ...song }) => {
      const audio = post.attachments.find((a) => a.type === 'audio');
      const image = post.attachments.find((a) => a.type === 'image');
      return {
        ...song,
        saved: post.saves.length > 0,
        collections: [...new Set(post.collected.map((c) => c.collection.title))],
        coverUrl: this.url(assets, image?.assetId ?? audio?.coverAssetId, userId),
        audio: audio ? { assetId: audio.assetId, url: this.url(assets, audio.assetId, userId), durationSec: assets.get(audio.assetId)?.durationSec ?? 0 } : null,
      };
    });
  }

  // ─── слайдер ───

  async saveCards(ref: string, userId: string, raw: unknown) {
    const { channel } = await this.requireRole(ref, userId, ['OWNER']);
    this.assertMayWrite(userId);
    const list = Array.isArray(raw) ? (raw as Body[]) : [];
    if (list.length > CHANNEL_LIMITS.cardsPerChannel) throw new BadRequestException('cards_limit');
    const cards = await Promise.all(
      list.map(async (c, position) => ({
        channelId: channel.id,
        position,
        title: parseText(c?.title, 120, 'card_invalid'),
        description: parseText(c?.description, 300, 'card_invalid'),
        text: parseText(c?.text, 2000, 'card_invalid'),
        imageAssetId: c?.imageAssetId ? await this.ownAsset(channel.id, c.imageAssetId, 'image') : null,
        audioAssetId: c?.audioAssetId ? await this.ownAsset(channel.id, c.audioAssetId, 'audio') : null,
        audioTitle: parseText(c?.audioTitle, 160, 'card_invalid'),
        postId: typeof c?.postId === 'string' && c.postId ? c.postId : null,
        wide: c?.wide === true,
      })),
    );
    const before = await this.prisma.channelCard.findMany({ where: { channelId: channel.id } });
    await this.media.setProtected(cards.flatMap((c) => [c.imageAssetId ?? '', c.audioAssetId ?? '']), !channel.isPublic);
    await this.prisma.$transaction([
      this.prisma.channelCard.deleteMany({ where: { channelId: channel.id } }),
      this.prisma.channelCard.createMany({ data: cards }),
    ]);
    await this.dropUnused(before.flatMap((c) => [c.imageAssetId, c.audioAssetId]).filter((v): v is string => Boolean(v)));
    return { ok: true };
  }

  // ─── защищённая отдача ───

  /** Файл, если этому зрителю он всё ещё доступен: подписку и права проверяем на каждый запрос. */
  async assetForViewer(assetId: string, userId: string) {
    const asset = await this.prisma.channelAsset.findUnique({ where: { id: assetId }, include: { channel: true } });
    if (!asset?.ready) throw new NotFoundException('asset_not_found');
    if (restrictions.has(userId, 'ban')) throw new ForbiddenException('restricted');
    if (await this.memberOf(asset.channelId, userId)) return asset;
    if (!asset.channel.isPublic) throw new ForbiddenException('subscribers_only');
    const closed = await this.prisma.channelAttachment.findFirst({
      where: { OR: [{ assetId }, { coverAssetId: assetId }], post: { access: 'PUBLIC' } },
    });
    const onCard = await this.prisma.channelCard.findFirst({ where: { OR: [{ imageAssetId: assetId }, { audioAssetId: assetId }] } });
    if (!closed && !onCard) throw new ForbiddenException('subscribers_only');
    return asset;
  }

  // ─── жалобы ───

  async report(ref: string, userId: string, body: Body) {
    const { channel } = await this.visible(ref, userId);
    const recent = await this.prisma.channelReport.count({ where: { reporterId: userId, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (recent >= CHANNEL_LIMITS.reportsPerHour) throw new HttpException('too_many_reports', HttpStatus.TOO_MANY_REQUESTS);
    const postId = typeof body.postId === 'string' ? body.postId : '';
    if (postId && !(await this.prisma.channelPost.findFirst({ where: { id: postId, channelId: channel.id } }))) {
      throw new NotFoundException('post_not_found');
    }
    const key = { channelId: channel.id, postId, reporterId: userId };
    await this.prisma.channelReport.upsert({
      where: { channelId_postId_reporterId: key },
      create: { ...key, reason: parseText(body.reason, 500, 'reason_invalid') },
      update: {},
    });
    return { ok: true };
  }
}

export const postInclude = (userId: string) => ({
  attachments: { orderBy: { position: 'asc' as const } },
  reactions: true,
  poll: { include: { votes: true } },
  saves: { where: { userId } },
  song: true,
  _count: { select: { comments: true } },
});
export type PostRow = Prisma.ChannelPostGetPayload<{ include: ReturnType<typeof postInclude> }>;

function presentSong(row: NonNullable<PostRow['song']>) {
  // служебные поля клиенту не нужны
  return { ...row, postId: undefined, searchText: undefined };
}

function newToken() {
  return randomBytes(18).toString('base64url');
}

function assetIdsOf(list: { assetId: string; coverAssetId?: string | null }[]) {
  return list.flatMap((a) => (a.coverAssetId ? [a.assetId, a.coverAssetId] : [a.assetId]));
}

function uniqueToConflict(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return new ConflictException('username_taken');
  return e;
}
