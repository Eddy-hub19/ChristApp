import { TrainingGround, TRAINING_CHAPTER } from './training';

interface Welcome {
  code: string;
  chapter: number;
  training: boolean;
  trainingFresh: boolean;
  sites: { id: number; built: boolean }[];
}

describe('учебная поляна', () => {
  const sent: string[] = [];
  const make = () => new TrainingGround({ send: (_k, e) => void sent.push(e), nameOf: () => Promise.resolve('Овечка'), log: () => {} });

  it('создаётся на главе со складом и без построек, повторный вход открывает ту же', async () => {
    const g = make();
    const a = await g.enter('c1', 'u1', 'Овечка', 0);
    if (!a.ok) throw new Error(a.error);
    const w = a.welcome as Welcome;
    // никаких «перезайдите» во время входа
    expect(sent).not.toContain('rs');
    expect(w).toMatchObject({ chapter: TRAINING_CHAPTER, training: true, trainingFresh: true });
    expect(w.sites.some((s) => s.built)).toBe(false);
    g.manager.leave('c1');
    const b = await g.enter('c2', 'u1', 'Овечка', 0);
    if (!b.ok) throw new Error(b.error);
    expect(b.welcome as Welcome).toMatchObject({ code: w.code, trainingFresh: false });
    await g.drop('u1');
    expect(g.store.rows.size).toBe(0);
    await g.manager.dispose();
  });
});
