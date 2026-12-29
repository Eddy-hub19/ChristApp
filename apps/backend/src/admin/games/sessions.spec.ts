import { GameSessions } from './sessions';

it('считает текущие и завершённые сессии', () => {
  const s = new GameSessions();
  s.sync(['a', 'b'], 0);
  s.sync(['b'], 60_000);
  expect(s.summary(120_000)).toEqual({ playing: 1, currentAvgSec: 120, completed: 1, completedAvgSec: 60 });
});
