import { ArrayMaxSize, IsArray, IsBoolean, Matches } from 'class-validator';

/** Скрыть или вернуть переписки; меняются только перечисленные, чтобы второе устройство не затирало выбор. */
export class HiddenChatsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(/^[\w-]{1,64}$/, { each: true })
  ids: string[];

  @IsBoolean()
  hidden: boolean;
}
