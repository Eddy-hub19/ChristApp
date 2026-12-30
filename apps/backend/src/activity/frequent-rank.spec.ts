import { ChatDay, FREQUENT, rankFeatures, rankPeople, SharedDay } from './frequent-rank';

const chat = (userId: string, ages: number[], mine: number, theirs: number): ChatDay[] =>
  ages.map((ageDays) => ({ userId, ageDays, mine, theirs }));
const play = (userId: string, ages: number[], minutes: number): SharedDay[] =>
  ages.map((ageDays) => ({ userId, ageDays, kind: 'kingdom', minutes }));

describe('rankPeople', () => {
  it('недавнее регулярное общение выше большого объёма старых сообщений', () => {
    expect(rankPeople([...chat('old', [60, 61, 62], 200, 200), ...chat('recent', [0, 1, 2, 3, 4], 4, 4)], [])).toEqual(['recent', 'old']);
  });

  it('входящий поток, монолог и мимолётное пересечение не попадают', () => {
    expect(
      rankPeople([...chat('spam', [0, 1], 0, 500), ...chat('silent', [0, 1], 10, 0)], play('passer', [0], FREQUENT.minMinutes - 1)),
    ).toEqual([]);
  });

  it('ежедневная игра без переписки выше редкой переписки', () => {
    expect(rankPeople(chat('writer', [10], 3, 3), play('player', [0, 1, 2, 3, 4], 30))).toEqual(['player', 'writer']);
  });
});

describe('rankFeatures', () => {
  it('недавние и регулярные функции выше давних', () => {
    expect(
      rankFeatures([
        { feature: 'music', ageDays: 50, visits: 20 },
        { feature: 'bible', ageDays: 0, visits: 2 },
        { feature: 'bible', ageDays: 1, visits: 2 },
      ]),
    ).toEqual(['bible', 'music']);
  });
});
