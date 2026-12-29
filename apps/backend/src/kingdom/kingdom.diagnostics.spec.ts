import { KingdomDiagnostics } from './kingdom.diagnostics';

describe('диагностика королевства', () => {
  it('считает тики, снимки, сохранения и переподключения', () => {
    let now = 1000;
    const d = new KingdomDiagnostics(() => now);
    d.tick(2);
    d.tick(4);
    d.snapshot('A', { x: 1 });
    d.saved('A');
    d.saveFailed('A');
    d.left('A', 'u1');
    now += 30_000;
    d.entered('A', 'u1', false);
    d.entered('A', 'u2', false);
    d.entered('A', 'u2', true);
    expect(d.summary()).toMatchObject({ tickAvgMs: 3, tickMaxMs: 4, snapshotBytes: 7, saves: 1, saveFailures: 1, lastSaveAt: 1000, reconnects: 2 });
    // долгое отсутствие - это новый вход, а не переподключение
    d.left('A', 'u1');
    now += 10 * 60_000;
    d.entered('A', 'u1', false);
    expect(d.room('A').reconnects).toBe(2);
  });
});
