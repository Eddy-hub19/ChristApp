import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { KingdomBugsController } from './kingdom.bugs.controller';
import { KingdomBugsService } from './kingdom.bugs.service';

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);
const file = (buffer: Buffer) => ({ buffer }) as Express.Multer.File;
const req = { user: { id: 'u1' } } as never;

function setup(ctx: unknown = { code: 'ABCDEF', name: 'Мир', mode: 'solo', chapter: 7, territory: 1, interior: -1, x: 10, y: 20 }) {
  const created: any[] = [];
  const prisma = {
    user: { findUnique: async () => ({ username: 'ed', nickname: null }) },
    kingdomBugReport: { create: async ({ data }: any) => (created.push(data), { id: 'r1' }) },
  };
  const cloud = { isReady: () => true, uploadBugImage: async () => 'https://img/x.jpg', destroyBugImages: async () => undefined };
  const service = new KingdomBugsService(prisma as never, cloud as never);
  const gateway = { manager: { bugContext: async () => ctx } };
  return { c: new KingdomBugsController(service, gateway as never, prisma as never, { allowed: async () => false } as never), created };
}

describe('KingdomBugsController', () => {
  it('принимает только текст, только скриншот и оба', async () => {
    const { c, created } = setup();
    await c.create([], { text: 'не работает', code: 'abcdef' }, req);
    await c.create([file(jpeg)], { code: 'ABCDEF' }, req);
    await c.create([file(jpeg), file(jpeg)], { text: 'x', code: 'ABCDEF', device: 'iPhone', version: '1' }, req);
    expect(created.map((d) => d.images.length)).toEqual([0, 1, 2]);
    expect(created[0]).toMatchObject({ userId: 'u1', username: 'ed', chapter: 7, roomName: 'Мир', mode: 'solo', x: 10, y: 20 });
  });
  it('пустой репорт и не-картинка отклоняются', async () => {
    const { c } = setup();
    await expect(c.create([], {}, req)).rejects.toBeInstanceOf(BadRequestException);
    await expect(c.create([file(Buffer.from('<svg></svg>'.padEnd(40)))], { text: 'x' }, req)).rejects.toBeInstanceOf(BadRequestException);
  });
  it('чужое королевство - 403', async () => {
    const { c } = setup(null);
    await expect(c.create([], { text: 'x', code: 'ABCDEF' }, req)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('ограничивает частоту отправки', async () => {
    const { c } = setup();
    for (let i = 0; i < 6; i++) await c.create([], { text: `b${i}` }, req);
    await expect(c.create([], { text: 'ещё' }, req)).rejects.toMatchObject({ status: 429 });
  });
});
