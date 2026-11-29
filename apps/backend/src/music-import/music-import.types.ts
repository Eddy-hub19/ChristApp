/** Контракт `AudioTrack` фронтенда (`providers/playerContext.ts`): сервер шлёт треки уже в таком виде. */
export interface ImportAudioTrack {
  id: string;
  audioUrl: string;
  title: string;
  artist?: string;
  cover?: string;
  /** Id очереди плеера (`setRoomQueue(queueId, …)`). */
  roomId: string;
}

/** Причина, по которой трек не попал в очередь. Тексты - на клиенте (next-intl), здесь только код. */
export type ImportFailureCode =
  | 'unavailable' // удалено, приватное, закрытое по региону/возрасту
  | 'too_long_or_big' // длиннее лимита или тяжелее --max-filesize
  | 'bot_check' // YouTube требует вход (IP дата-центра): нужны cookies
  | 'download_failed'
  | 'upload_failed';

export interface ImportFailure {
  videoId: string;
  title: string;
  code: ImportFailureCode;
}

export type ImportJobStatus = 'running' | 'done' | 'error';

export interface ImportStartedEvent {
  jobId: string;
  queueId: string;
  total: number;
  /** Сколько записей плейлиста пропущено сразу (приватные, удалённые, дубликаты). */
  skipped: number;
}

export interface ImportProgressEvent {
  jobId: string;
  queueId: string;
  /** Сколько треков уже обработано (готовых + ошибочных), 1..total. */
  index: number;
  total: number;
  status: 'ready' | 'failed';
  /** Трек был уже скачан раньше (взят из БД). */
  cached?: boolean;
  track?: ImportAudioTrack;
  failure?: ImportFailure;
}

export interface ImportDoneEvent {
  jobId: string;
  queueId: string;
  total: number;
  ready: number;
  failed: number;
}

export interface ImportErrorEvent {
  jobId: string;
  /** Импорт остановлен целиком (плейлист не открылся, пустой, YouTube требует вход, сервер не настроен). */
  code: 'playlist_unavailable' | 'empty' | 'bot_check' | 'internal';
}

export interface ImportJobSnapshot {
  jobId: string;
  queueId: string;
  status: ImportJobStatus;
  total: number;
  tracks: ImportAudioTrack[];
  failures: ImportFailure[];
  errorCode?: ImportErrorEvent['code'];
}
