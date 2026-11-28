# Импорт плейлистов в плеер

`POST /api/music/import-playlist` `{ url, roomId? }` -> `202 { jobId, queueId }`. Дальше всё идёт по сокету `/music-import`
(тот же JWT, что у чата): `playlist:import:started`, `playlist:import:progress` (готовый `AudioTrack` или причина сбоя),
`playlist:import:done`, `playlist:import:error`. `GET /api/music/import-playlist/:jobId` - снимок задачи после обрыва сокета.

Только ссылки https на YouTube / YouTube Music. До 100 треков, видео длиннее 20 минут и тяжелее 50 МБ пропускаются.
Скачанные треки кэшируются в таблице `ImportedTrack` (по id видео): повторный импорт не качает заново.

## Настройка

- `YOUTUBE_COOKIES_PATH` - cookies (Netscape) для обхода проверки «not a bot» на IP дата-центров. Смонтируйте файл как secret/volume.
  Три проверки подряд - импорт останавливается с ошибкой `bot_check`.
- `YTDLP_BIN`, `YTDLP_AUDIO_FORMAT` (`mp3` | `m4a`) - см. `apps/backend/.env.example`.

## Обновление yt-dlp

YouTube регулярно ломает экстракторы, поэтому yt-dlp нужно обновлять чаще самого приложения:

- пересобирайте образ по расписанию (Dockerfile тянет `releases/latest`), либо
- в контейнере: `docker compose exec backend yt-dlp -U` (бинарник принадлежит пользователю `node`; после рестарта контейнера
  обновление теряется, поэтому для постоянного эффекта нужен ребилд).

Если импорт массово падает с `download_failed`, первым делом обновите yt-dlp.
