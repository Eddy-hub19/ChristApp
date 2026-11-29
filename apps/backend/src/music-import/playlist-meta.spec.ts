import { bestThumbnail, normalizePlaylist, parseImportUrl, splitTitle } from './playlist-meta';

describe('parseImportUrl', () => {
  it('принимает плейлист и видео YouTube', () => {
    expect(parseImportUrl('https://music.youtube.com/playlist?list=OLAK5uy_abcdefghij')?.key).toBe('OLAK5uy_abcdefghij');
    expect(parseImportUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabcdefghijk')?.url).toBe(
      'https://www.youtube.com/playlist?list=PLabcdefghijk',
    );
    expect(parseImportUrl('https://youtu.be/dQw4w9WgXcQ')?.key).toBe('dQw4w9WgXcQ');
  });

  it('отклоняет чужие хосты, http, учётные данные и мусор', () => {
    for (const bad of [
      'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://evil.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
      'https://user:pw@www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=short',
      'https://www.youtube.com/',
      'file:///etc/passwd',
      '--exec=rm',
      42,
    ]) {
      expect(parseImportUrl(bad)).toBeNull();
    }
  });
});

describe('splitTitle', () => {
  it('делит «Исполнитель - Название»', () => {
    expect(splitTitle('Hillsong - Oceans', 'Chan')).toEqual({ artist: 'Hillsong', title: 'Oceans' });
    expect(splitTitle('Artist – Song – Live', 'Chan')).toEqual({ artist: 'Artist', title: 'Song – Live' });
  });
  it('«Название - Исполнитель»: меняет стороны, если справа имя канала', () => {
    expect(splitTitle('BELLAKEO (Video Oficial) - Peso Pluma, Anitta', 'Peso Pluma')).toEqual({
      artist: 'Peso Pluma, Anitta',
      title: 'BELLAKEO (Video Oficial)',
    });
    expect(splitTitle('Hillsong - Oceans', 'Hillsong')).toEqual({ artist: 'Hillsong', title: 'Oceans' });
  });
  it('без разделителя берёт канал и убирает «- Topic»', () => {
    expect(splitTitle('Oceans', 'Hillsong United - Topic')).toEqual({ artist: 'Hillsong United', title: 'Oceans' });
    expect(splitTitle('Song', null)).toEqual({ artist: '', title: 'Song' });
  });
  it('дефис без текста с одной стороны не делит', () => {
    expect(splitTitle('- Intro', 'Chan').title).toBe('- Intro');
  });
});

describe('bestThumbnail', () => {
  it('берёт самую крупную https-миниатюру', () => {
    expect(
      bestThumbnail(
        [
          { url: 'https://a/s.jpg', width: 120, height: 90 },
          { url: 'https://a/l.jpg', width: 1280, height: 720 },
          { url: 'http://a/x.jpg', width: 4000, height: 4000 },
        ],
        'dQw4w9WgXcQ',
      ),
    ).toBe('https://a/l.jpg');
  });
  it('без миниатюр - hqdefault', () => {
    expect(bestThumbnail(undefined, 'dQw4w9WgXcQ')).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });
});

describe('normalizePlaylist', () => {
  it('отфильтровывает приватные, удалённые, дубликаты и битые id', () => {
    const { tracks, skipped } = normalizePlaylist({
      channel: 'Album Artist',
      entries: [
        { id: 'aaaaaaaaaaa', title: 'One', duration: 200.4 },
        { id: 'bbbbbbbbbbb', title: '[Private video]' },
        { id: 'ccccccccccc', title: '[Deleted video]' },
        { id: 'aaaaaaaaaaa', title: 'One again' },
        { id: 'bad', title: 'Broken id' },
      ],
    });
    expect(tracks).toEqual([
      expect.objectContaining({ videoId: 'aaaaaaaaaaa', title: 'One', artist: 'Album Artist', durationSec: 200 }),
    ]);
    expect(skipped).toBe(4);
  });
  it('одиночное видео без entries', () => {
    expect(normalizePlaylist({ id: 'aaaaaaaaaaa', title: 'A - B' }).tracks).toHaveLength(1);
  });
});
