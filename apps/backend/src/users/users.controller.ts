import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Param,
  Query,
  Patch,
  Post,
  Req,
  ServiceUnavailableException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AllowWithoutNickname } from 'src/auth/allow-without-nickname.decorator';
import { uploadErrorMessage } from 'src/common/upload-error-message';
import { HiddenChatsDto } from './dto/hidden-chats.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';
import { ChatGateway } from 'src/chat/chat.gateway';

const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

@Controller('users')
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('me/hidden-chats')
  hiddenChats(@Req() req: { user: { id: string } }) {
    return this.usersService.hiddenChats(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('me/hidden-chats')
  setHiddenChats(@Req() req: { user: { id: string } }, @Body() body: HiddenChatsDto) {
    return this.usersService.setHiddenChats(req.user.id, body.ids, body.hidden);
  }

  @UseGuards(JwtAuthGuard)
  @AllowWithoutNickname()
  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: memoryStorage(),
      limits: { fileSize: AVATAR_MAX_BYTES },
      fileFilter: (_req, file, cb) => {
        const type = (file.mimetype ?? '').split(';')[0].trim().toLowerCase();
        if (type.startsWith('image/')) {
          cb(null, true);
        } else {
          cb(null, false);
        }
      },
    }),
  )
  async uploadAvatar(
    @Req() req: { user: { id: string } },
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!this.cloudinaryService.isReady()) {
      throw new ServiceUnavailableException(
        'Загрузка аватара недоступна: задайте CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET в .env (см. backend/.env.example).',
      );
    }

    if (!file?.buffer?.length) {
      throw new BadRequestException(
        'Нужен файл изображения (любой поддерживаемый браузером формат), до 5 МБ',
      );
    }

    try {
      const url = await this.cloudinaryService.uploadUserAvatar(
        file.buffer,
        req.user.id,
      );
      return this.usersService.setAvatarUrl(req.user.id, url);
    } catch (err) {
      this.logger.warn('uploadAvatar failed', err);
      const reason = uploadErrorMessage(err);
      throw new ServiceUnavailableException(
        `Не удалось загрузить аватар: ${reason}`,
      );
    }
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async updateMe(
    @Req() req: { user: { id: string } },
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateProfile(req.user.id, dto);
    if (dto.bubbleStyle !== undefined) {
      this.chatGateway.notifyBubbleStyleChanged(
        req.user.id,
        updated.bubbleStyle,
      );
    }
    return updated;
  }

  /** Засчитать визит за сегодня (дата клиента) и получить серию дней; `seed` - разовый перенос из localStorage. */
  @UseGuards(JwtAuthGuard)
  @Post('me/streak')
  @HttpCode(200)
  recordStreak(
    @Req() req: { user: { id: string } },
    @Body() body: { ymd?: unknown; seed?: unknown },
  ) {
    return this.usersService.recordStreakVisit(
      req.user.id,
      body?.ymd,
      body?.seed,
    );
  }

  /** Свой прогресс чтения Библии (число прочитанных глав и последнее место) для профиля. */
  @UseGuards(JwtAuthGuard)
  @Post('me/bible-progress')
  @HttpCode(200)
  recordBibleProgress(
    @Req() req: { user: { id: string } },
    @Body() body: unknown,
  ) {
    return this.usersService.recordBibleProgress(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/stats')
  getUserStats(@Param('id') id: string) {
    return this.usersService.getUserStats(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/avatar-likes')
  getMyAvatarLikes(@Req() req: { user: { id: string } }) {
    return this.usersService.getAvatarLikesReceivedCount(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  getAllUsers(
    @Req() req: { user: { id: string } },
    @Query('q') q?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
    @Query('ids') ids?: string,
  ) {
    // Без параметров — прежний контракт (полный массив). С q/limit/cursor — страница `{ items, nextCursor }`.
    if (q === undefined && limit === undefined && cursor === undefined && ids === undefined) {
      return this.usersService.getAllUsers(req.user.id);
    }
    return this.usersService.searchUsers(req.user.id, {
      q,
      limit: limit === undefined ? undefined : Number(limit),
      cursor: cursor || undefined,
      ids: ids === undefined ? undefined : ids.split(',').map((id) => id.trim()),
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get(':userId/avatar-likes')
  getUserAvatarLikes(
    @Param('userId') userId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.usersService.getAvatarLikeState(userId, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':userId/avatar-likes/toggle')
  @HttpCode(200)
  toggleUserAvatarLike(
    @Param('userId') userId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.usersService.toggleAvatarLike(userId, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getUserById(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.usersService.getUserById(id, req.user.id);
  }
}
