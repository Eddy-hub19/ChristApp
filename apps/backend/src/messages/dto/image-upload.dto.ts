import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Спільне тіло multipart для /messages/image та /messages/file. */
export class ImageUploadDto {
  @IsString()
  @IsNotEmpty()
  roomId: string;

  @IsString()
  @IsOptional()
  replyToId?: string;

  /** Підпис до фото. */
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  caption?: string;

  /** Фото одного відправлення збираються в альбом. */
  @IsOptional()
  @Matches(/^[\w-]{8,64}$/)
  albumId?: string;
}
