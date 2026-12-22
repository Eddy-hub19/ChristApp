// Проверка лимита 1000: summary / батч для push / badge дают одно число; чтение капнутой комнаты уменьшает итог ровно на cap.
// Подготовка: пользователи capa..cape через /register, DM-комнаты capa<->capb..cape с 1500/1001/5/0 сообщений от собеседника (createdAt в UTC в прошлом!).
// Запуск: cd apps/backend && set -a && . ./.env && set +a && DATABASE_URL=<перф-БД> node <этот файл> (после nest build).
const { NestFactory } = require('@nestjs/core'); const { AppModule } = require('/Users/eduardsekan/ChristApp/apps/backend/dist/src/app.module');
const { MessagesService } = require('/Users/eduardsekan/ChristApp/apps/backend/dist/src/messages/messages.service'); const { PushService } = require('/Users/eduardsekan/ChristApp/apps/backend/dist/src/push/push.service'); const { PrismaService } = require('/Users/eduardsekan/ChristApp/apps/backend/dist/src/prisma/prisma.service');
(async () => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const ms = app.get(MessagesService), ps = app.get(PushService), prisma = app.get(PrismaService);
  const u = (await prisma.user.findFirst({ where: { username: 'capa' } })).id;
  const s = await ms.getUnreadSummary(u); const t = (await ms.getUnreadTotalsForUsers([u])).get(u);
  const b = await ps.getUnreadSummaryWithBadge(u);
  console.log(JSON.stringify({ summaryTotal: s.totalUnread, batchTotal: t, badge: b.badge, equal: s.totalUnread === t && t === b.badge.unreadCount }));
  // чтение самой большой комнаты обнуляет её, а глобальный счётчик уменьшается ровно на 1000 (а не на реальные 1500)
  const big = s.rooms.filter(r => r.capped && r.roomId !== '00000000-0000-0000-0000-000000000001')[0];
  await ms.markRoomAsRead(big.roomId, u);
  const s2 = await ms.getUnreadSummary(u);
  console.log(JSON.stringify({ afterReadBigRoom: s2.totalUnread, room: s2.rooms.find(r => r.roomId === big.roomId) }));
  await app.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
