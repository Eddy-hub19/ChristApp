import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, Put, Query, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Readable } from 'stream';
import type { ReadableStream } from 'stream/web';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { ChannelExtrasService } from './channel-extras.service';
import { ChannelMediaService } from './channel-media.service';
import { ChannelsService } from './channels.service';

type Json = Record<string, unknown>;

function me(req: Request) {
  const id = (req.user as { id?: string } | undefined)?.id;
  if (!id) throw new UnauthorizedException();
  return id;
}

/** Байты закрытых файлов. Без JwtAuthGuard: <audio> и <img> не шлют заголовки, поэтому пропуск в адресе. */
@Controller('channels/media')
export class ChannelMediaController {
  constructor(
    private readonly channels: ChannelsService,
    private readonly media: ChannelMediaService,
  ) {}

  @Get(':assetId')
  async stream(@Param('assetId') assetId: string, @Query('t') token: string, @Req() req: Request, @Res() res: Response) {
    const viewer = this.media.viewerOf(assetId, String(token ?? ''));
    if (!viewer) throw new ForbiddenException('token_invalid');
    const asset = await this.channels.assetForViewer(assetId, viewer);
    const range = req.headers.range;
    const origin = await fetch(this.media.originUrl(asset), range ? { headers: { range } } : undefined);
    res.status(origin.status);
    for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const value = origin.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.setHeader('cache-control', 'private, max-age=600');
    if (!origin.body) {
      res.end();
      return;
    }
    const stream = Readable.fromWeb(origin.body as ReadableStream);
    res.on('close', () => stream.destroy());
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  }
}

/** Данные для предпросмотра ссылки: без входа, только открытые каналы. */
@Controller('channels/public')
export class ChannelPublicController {
  constructor(private readonly extras: ChannelExtrasService) {}

  @Get(':username')
  card(@Param('username') username: string) {
    return this.extras.publicCard(username);
  }
}

@UseGuards(JwtAuthGuard)
@Controller('channels')
export class ChannelsController {
  constructor(
    private readonly channels: ChannelsService,
    private readonly media: ChannelMediaService,
    private readonly extras: ChannelExtrasService,
  ) {}

  @Get()
  mine(@Req() req: Request) {
    return this.channels.mine(me(req));
  }

  @Get('search')
  search(@Req() req: Request, @Query('q') q?: string) {
    return this.channels.search(me(req), q);
  }

  @Get('explore')
  explore(@Req() req: Request, @Query('page') page?: string) {
    return this.channels.explore(me(req), page);
  }

  @Post()
  create(@Req() req: Request, @Body() body: Json) {
    return this.channels.create(me(req), body);
  }

  @Post('uploads/:assetId/complete')
  complete(@Req() req: Request, @Param('assetId') assetId: string) {
    return this.media.complete(assetId, me(req));
  }

  @Post('views')
  view(@Req() req: Request, @Body() body: Json) {
    return this.channels.view(me(req), body.postIds);
  }

  @Patch('posts/:postId')
  updatePost(@Req() req: Request, @Param('postId') postId: string, @Body() body: Json) {
    return this.channels.updatePost(postId, me(req), body);
  }

  @Delete('posts/:postId')
  deletePost(@Req() req: Request, @Param('postId') postId: string) {
    return this.channels.deletePost(postId, me(req));
  }

  @Post('posts/:postId/pin')
  pin(@Req() req: Request, @Param('postId') postId: string, @Body() body: Json) {
    return this.channels.pin(postId, me(req), body.pinned);
  }

  @Get('posts/:postId/reactions')
  reactors(@Req() req: Request, @Param('postId') postId: string) {
    return this.channels.reactors(postId, me(req));
  }

  @Post('posts/:postId/reactions')
  react(@Req() req: Request, @Param('postId') postId: string, @Body() body: Json) {
    return this.channels.react(postId, me(req), body.emoji);
  }

  @Get('saved')
  saved(@Req() req: Request) {
    return this.extras.saved(me(req));
  }

  @Post('posts/:postId/save')
  save(@Req() req: Request, @Param('postId') postId: string, @Body() body: Json) {
    return this.extras.save(postId, me(req), body.saved);
  }

  @Post('posts/:postId/vote')
  vote(@Req() req: Request, @Param('postId') postId: string, @Body() body: Json) {
    return this.extras.vote(postId, me(req), body.options);
  }

  @Get('posts/:postId/comments')
  comments(@Req() req: Request, @Param('postId') postId: string, @Query('cursor') cursor?: string) {
    return this.extras.comments(postId, me(req), cursor);
  }

  @Post('posts/:postId/comments')
  comment(@Req() req: Request, @Param('postId') postId: string, @Body() body: Json) {
    return this.extras.addComment(postId, me(req), body);
  }

  @Delete('comments/:commentId')
  deleteComment(@Req() req: Request, @Param('commentId') commentId: string) {
    return this.extras.deleteComment(commentId, me(req));
  }

  @Put(':ref/sections')
  sections(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.extras.saveSections(ref, me(req), body.sections);
  }

  @Get(':ref/tracks')
  tracks(@Req() req: Request, @Param('ref') ref: string) {
    return this.extras.tracks(ref, me(req));
  }

  @Get(':ref/songs')
  songs(@Req() req: Request, @Param('ref') ref: string, @Query('q') q?: string, @Query('sort') sort?: string, @Query('invite') invite?: string) {
    return this.channels.songs(ref, me(req), q, sort, invite);
  }

  @Get(':ref/collections')
  collections(@Req() req: Request, @Param('ref') ref: string, @Query('invite') invite?: string) {
    return this.extras.collections(ref, me(req), invite);
  }

  @Post(':ref/collections')
  createCollection(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.extras.saveCollection(ref, me(req), body);
  }

  @Patch(':ref/collections/:id')
  updateCollection(@Req() req: Request, @Param('ref') ref: string, @Param('id') id: string, @Body() body: Json) {
    return this.extras.saveCollection(ref, me(req), body, id);
  }

  @Delete(':ref/collections/:id')
  deleteCollection(@Req() req: Request, @Param('ref') ref: string, @Param('id') id: string) {
    return this.extras.deleteCollection(ref, me(req), id);
  }

  @Get(':ref')
  get(@Req() req: Request, @Param('ref') ref: string, @Query('invite') invite?: string) {
    return this.channels.get(ref, me(req), invite);
  }

  @Patch(':ref')
  update(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.update(ref, me(req), body);
  }

  @Delete(':ref')
  remove(@Req() req: Request, @Param('ref') ref: string) {
    return this.channels.remove(ref, me(req));
  }

  @Get(':ref/posts')
  feed(@Req() req: Request, @Param('ref') ref: string, @Query('cursor') cursor?: string, @Query('invite') invite?: string, @Query('post') post?: string, @Query('section') section?: string) {
    return this.channels.feed(ref, me(req), cursor, invite, post, section);
  }

  @Post(':ref/posts')
  createPost(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.createPost(ref, me(req), body);
  }

  @Post(':ref/uploads')
  sign(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.signUpload(ref, me(req), body);
  }

  @Put(':ref/cards')
  cards(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.saveCards(ref, me(req), body.cards);
  }

  @Post(':ref/subscribe')
  subscribe(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.subscribe(ref, me(req), body.invite);
  }

  @Delete(':ref/subscribe')
  unsubscribe(@Req() req: Request, @Param('ref') ref: string) {
    return this.channels.unsubscribe(ref, me(req));
  }

  @Post(':ref/notify')
  notify(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.setNotify(ref, me(req), body.notify);
  }

  @Post(':ref/seen')
  seen(@Req() req: Request, @Param('ref') ref: string) {
    return this.channels.markSeen(ref, me(req));
  }

  @Get(':ref/members')
  members(@Req() req: Request, @Param('ref') ref: string, @Query('page') page?: string) {
    return this.channels.members(ref, me(req), Math.max(1, Math.floor(Number(page)) || 1));
  }

  @Post(':ref/members/:userId/role')
  role(@Req() req: Request, @Param('ref') ref: string, @Param('userId') userId: string, @Body() body: Json) {
    return this.channels.setRole(ref, me(req), userId, body.role);
  }

  @Delete(':ref/members/:userId')
  removeMember(@Req() req: Request, @Param('ref') ref: string, @Param('userId') userId: string) {
    return this.channels.removeMember(ref, me(req), userId);
  }

  @Post(':ref/report')
  report(@Req() req: Request, @Param('ref') ref: string, @Body() body: Json) {
    return this.channels.report(ref, me(req), body);
  }
}
