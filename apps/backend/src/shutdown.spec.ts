import { readFileSync } from 'fs';
import { join } from 'path';
import { Injectable, OnApplicationShutdown, OnModuleDestroy } from '@nestjs/common';
import { Test } from '@nestjs/testing';

/** Порядок зупинки: усі onModuleDestroy (збереження кімнат Kingdom, lastSeen) завершуються ДО закриття пулу БД. */
const order: string[] = [];

@Injectable()
class Saver implements OnModuleDestroy {
  async onModuleDestroy() {
    order.push('save:start');
    await new Promise((r) => setTimeout(r, 20));
    order.push('save:done');
  }
}

@Injectable()
class Db implements OnApplicationShutdown {
  onApplicationShutdown() {
    order.push('db:closed');
  }
}

describe('graceful shutdown', () => {
  it('main.ts вмикає enableShutdownHooks (інакше SIGTERM не викликає onModuleDestroy)', () => {
    const main = readFileSync(join(__dirname, 'main.ts'), 'utf8');
    expect(main).toContain('app.enableShutdownHooks()');
  });

  it('пул БД закривається після завершення асинхронних onModuleDestroy', async () => {
    order.length = 0;
    const moduleRef = await Test.createTestingModule({ providers: [Saver, Db] }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    await app.close();
    expect(order).toEqual(['save:start', 'save:done', 'db:closed']);
  });
});
