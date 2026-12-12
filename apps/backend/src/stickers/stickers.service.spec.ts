import { StickersService, USER_STICKERS_MAX, isPng } from './stickers.service';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(32),
]);

function make(count = 0, ready = true) {
  const rows: Array<{ id: string; userId: string; url: string }> = [];
  const prisma = {
    userSticker: {
      count: async () => count,
      create: async ({ data }: { data: { userId: string; url: string } }) => {
        rows.push({ id: 's1', ...data });
        return { id: 's1', url: data.url, width: 100, height: 80 };
      },
      deleteMany: async ({ where }: { where: { id: string; userId: string } }) => ({
        count: rows.filter((r) => r.id === where.id && r.userId === where.userId).length,
      }),
      findMany: async () => rows,
    },
  };
  const cloudinary = {
    isReady: () => ready,
    uploadUserSticker: async () => ({ url: 'https://x/s.png', width: 100, height: 80 }),
  };
  return { svc: new StickersService(prisma as never, cloudinary as never), rows };
}

describe('StickersService', () => {
  it('accepts only PNG, saves the sticker for the owner', async () => {
    expect(isPng(PNG)).toBe(true);
    expect(isPng(Buffer.from('not a png at all'))).toBe(false);
    const { svc, rows } = make();
    await expect(svc.add('u1', Buffer.from('nope nope nope'))).rejects.toMatchObject({ response: { code: 'not_png' } });
    const res = await svc.add('u1', PNG);
    expect(res.url).toBe('https://x/s.png');
    expect(rows[0].userId).toBe('u1');
  });

  it('rejects a full pack and unavailable uploads', async () => {
    await expect(make(USER_STICKERS_MAX).svc.add('u1', PNG)).rejects.toMatchObject({ response: { code: 'pack_full' } });
    await expect(make(0, false).svc.add('u1', PNG)).rejects.toMatchObject({ response: { code: 'upload_unavailable' } });
  });

  it('only the owner can delete a sticker', async () => {
    const { svc } = make();
    await svc.add('u1', PNG);
    await expect(svc.remove('u2', 's1')).rejects.toMatchObject({ response: { code: 'not_found' } });
    await expect(svc.remove('u1', 's1')).resolves.toBeUndefined();
  });
});
