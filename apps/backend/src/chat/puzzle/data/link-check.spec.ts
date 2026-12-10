// eslint-disable-next-line @typescript-eslint/no-var-requires
const { classify, checkOne, checkAll } = require('../../../../scripts/puzzle-images/link-check.cjs');

const res = (status: number, type = 'image/webp') => ({
  status,
  headers: { get: (h: string) => (h.toLowerCase() === 'content-type' ? type : null) },
  body: null,
});
const noSleep = () => Promise.resolve();

describe('puzzle link check', () => {
  it('classify: ok / dead / temporary', () => {
    expect(classify({ status: 200, type: 'image/webp' })).toBe('ok');
    expect(classify({ status: 200, type: 'text/html' })).toBe('temporary');
    expect(classify({ status: 404, type: '' })).toBe('dead');
    expect(classify({ status: 410, type: '' })).toBe('dead');
    expect(classify({ status: 503, type: '' })).toBe('temporary');
    expect(classify({ status: 0, type: '' })).toBe('temporary');
  });

  it('dead only after a repeated 404', async () => {
    const f = jest.fn().mockResolvedValue(res(404, 'application/octet-stream'));
    const r = await checkOne({ id: 'a', url: 'u' }, f, noSleep);
    expect(r.status).toBe('dead');
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('a 404 that recovers on retry is ok; 404 then 5xx is temporary', async () => {
    const recovers = jest.fn().mockResolvedValueOnce(res(404)).mockResolvedValueOnce(res(200));
    expect((await checkOne({ id: 'a', url: 'u' }, recovers, noSleep)).status).toBe('ok');
    const flaky = jest.fn().mockResolvedValueOnce(res(404)).mockResolvedValueOnce(res(503));
    expect((await checkOne({ id: 'a', url: 'u' }, flaky, noSleep)).status).toBe('temporary');
  });

  it('network errors and timeouts are temporary, never dead', async () => {
    const f = jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    const r = await checkOne({ id: 'a', url: 'u' }, f, noSleep);
    expect(r.status).toBe('temporary');
    expect(r.error).toBe('timeout');
  });

  it('falls back to GET when HEAD is not allowed, and keeps result order', async () => {
    const f = jest.fn(async (_u: string, init: { method: string }) => (init.method === 'HEAD' ? res(405) : res(200)));
    const out = await checkAll([{ id: '1', url: 'a' }, { id: '2', url: 'b' }, { id: '3', url: 'c' }], f, noSleep);
    expect(out.map((o: { id: string }) => o.id)).toEqual(['1', '2', '3']);
    expect(out.every((o: { status: string }) => o.status === 'ok')).toBe(true);
  });
});
