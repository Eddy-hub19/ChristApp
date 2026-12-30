import { ChatDay, FREQUENT, rankFrequentChats } from './frequent-chats';

const days = (
  roomId: string,
  ages: number[],
  mine: number,
  theirs: number,
): ChatDay[] => ages.map((ageDays) => ({ roomId, ageDays, mine, theirs }));

describe('rankFrequentChats', () => {
  it('недавнее регулярное общение выше большого объёма старых сообщений', () => {
    expect(
      rankFrequentChats([
        ...days('old', [60, 61, 62], 200, 200),
        ...days('recent', [0, 1, 2, 3, 4], 4, 4),
      ]),
    ).toEqual(['recent', 'old']);
  });

  it('входящий поток и монолог не попадают в частые', () => {
    expect(
      rankFrequentChats([
        ...days('spam', [0, 1, 2], 0, 500),
        ...days('silent', [0, 1, 2], 10, 0),
        ...days('few', [0], FREQUENT.minOwn - 1, 5),
      ]),
    ).toEqual([]);
  });

  it('взаимный разговор выше одностороннего, регулярный - выше разового', () => {
    expect(
      rankFrequentChats([
        ...days('flood', [1, 2], 5, 100),
        ...days('mutual', [1, 2], 5, 5),
        ...days('once', [1], 10, 10),
      ]),
    ).toEqual(['mutual', 'once', 'flood']);
  });

  it('не больше лимита и без повторов', () => {
    const many = Array.from({ length: 15 }, (_, i) =>
      days(`r${i}`, [0, 1], 3, 3),
    ).flat();
    const ids = rankFrequentChats(many);
    expect(ids).toHaveLength(FREQUENT.limit);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
