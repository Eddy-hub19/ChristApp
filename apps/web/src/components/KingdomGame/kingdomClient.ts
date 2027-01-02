import type { ChapterTimes } from "./campaign/campaignTimes";
import createSocket from "socket.io-client";
import { getSocketPath } from "@/lib/apiBase";
import type { SnapshotMsg, WelcomeMsg } from "./kingdomWorld";
import type { VoicePayload } from "./kingdomVoice";

export type KingdomErrorCode = "full" | "busy" | "notfound" | "skin" | "taken" | "error" | "connect" | "limit" | "preview";
export type KingdomClosedReason = "deleted" | "reset" | "left" | "revoked";
type TrafficListener = (event: string, ...args: unknown[]) => void;
type Sock = ReturnType<typeof createSocket> & {
  onAny?: (listen: TrafficListener) => void;
  offAny?: (listen: TrafficListener) => void;
  onAnyOutgoing?: (listen: TrafficListener) => void;
  offAnyOutgoing?: (listen: TrafficListener) => void;
};

export interface KingdomClientOpts {
  traffic?: import("./kingdomGraphics").KingdomTraffic;
  url: string;
  token: string;
  onWelcome: (w: WelcomeMsg, reconnected: boolean) => void;
  /** Сервер вернул сюжет к началу главы (клиент сейчас переподключится за новым состоянием). */
  onRestarted?: () => void;
  onSnapshot: (s: SnapshotMsg) => void;
  onPartner: (m: { i: number; name?: string; skin?: number; online: boolean }) => void;
  onAchievement?: (a: { id: string; rubies: number; balance: number }) => void;
  onReward: (r: { chapter: number; rubies: number; balance: number; secret?: number }) => void;
  /** Состав кампании изменился (открылся новый блок): сырой ответ сервера, разбирается `parseCampaignView`. */
  onCampaign?: (raw: unknown) => void;
  /** Состояние экспедиции (глава 10) изменилось. */
  onExpedition?: (m: { ms: number; m: number }) => void;
  /** Кафе в Варрене: приходит целиком при изменении. */
  onCafe?: (m: unknown) => void;
  onError: (code: KingdomErrorCode) => void;
  /** Отказ действия со зданием: poor/cap/far/cooldown/locked/none/bad. */
  onUseError?: (code: string, scope?: "bench") => void;
  /** Связь оборвалась/вернулась: UI показывает «Переподключаемся…». */
  onLink: (up: boolean) => void;
  /** Скин/телосложение/скорость обновлены (после покупки в магазине). */
  onPerks?: (m: { skin: number; body: number; speed: number; wings?: { vip: boolean; on: boolean; fly: number; cd: number } }) => void;
  /** Сигналинг голосового чата от напарника (только сигналы; звук идёт напрямую через WebRTC). */
  onVoice?: (m: { f?: number; d?: VoicePayload }) => void;
  /** Королевство закрыто сервером (удалено/сброшено/вы вышли): вернуться в лобби. */
  onClosed: (reason: KingdomClosedReason) => void;
}

export type TestCreate = { mode: "solo" | "coop"; name: string; chapter?: number; event?: string };
type Entry = { ev: "kc" | "kk" | "kj" | "tn" | "rp" | "ob"; test?: "create" | "open" | "join"; body: { skin?: number; ticket?: string; code?: string; mode?: "solo" | "coop"; name?: string; chapter?: number; event?: string } };

/** Тонкий клиент `/kingdom`: вход, ввод [угол, сила] (с keepalive), автоповтор входа после обрыва. Состояние мира - в KingdomWorld. */
export class KingdomClient {
  private socket: Sock;
  private entry: Entry | null = null;
  private joined = false;
  /** Команды тестировщика, ждущие ответа. */
  private testPending = new Set<() => void>();
  private disposed = false;
  private lastSent = { ang: 0, pw: 0, at: 0 };
  private keepalive: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly o: KingdomClientOpts) {
    const s: Sock = createSocket(o.url, {
      path: getSocketPath(),
      auth: { token: o.token },
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 400,
      reconnectionDelayMax: 2000,
    });
    this.socket = s;
    if (o.traffic) {
      s.onAny?.(o.traffic.incoming);
      s.onAnyOutgoing?.(o.traffic.outgoing);
    }
    s.on("connect", () => {
      o.onLink(true);
      // обрыв посреди игры: повторяем тот же вход, сервер вернёт ту же овечку
      if (this.entry && this.joined) this.send(this.entry);
    });
    s.on("disconnect", () => o.onLink(false));
    s.on("connect_error", () => o.onError("connect"));
    s.on("w", (w: WelcomeMsg) => {
      const re = this.joined;
      this.joined = true;
      // переподключение после «создать» должно открыть то же королевство, а не создать ещё одно
      const e = this.entry;
      if (e && (e.ev === "kc" || e.test === "create")) {
        this.entry = { ev: "kk", test: e.test && "open", body: { skin: e.body.skin, code: w.code } };
      }
      o.onWelcome(w, re);
    });
    s.on("s", (m: SnapshotMsg) => o.onSnapshot(m));
    s.on("pk", (m: Parameters<NonNullable<KingdomClientOpts["onPerks"]>>[0]) => {
      o.onPerks?.(m);
    });
    s.on("vs", (m: { f?: number; d?: VoicePayload }) => o.onVoice?.(m));
    s.on("pj", (m: Parameters<KingdomClientOpts["onPartner"]>[0]) => o.onPartner(m));
    s.on("r", (m: Parameters<KingdomClientOpts["onReward"]>[0]) => o.onReward(m));
    s.on("ach", (m: { id: string; rubies: number; balance: number }) => o.onAchievement?.(m));
    s.on("cmp", (m: unknown) => o.onCampaign?.(m));
    s.on("ex", (m: { ms: number; m: number }) => o.onExpedition?.(m));
    // глава начата заново: переподключаемся тем же путём, что и после обрыва, и получаем свежее состояние мира
    s.on("cf", (m: unknown) => o.onCafe?.(m));
    s.on("rs", () => {
      // сервер шлёт `rs` раньше ответа на команду, а переподключение этот ответ теряет
      this.testPending.forEach((done) => done());
      o.onRestarted?.();
      s.disconnect();
      s.connect();
    });
    s.on("ue", (m: { c?: string; scope?: "bench" }) => o.onUseError?.(m?.c ?? "bad", m?.scope));
    s.on("e", (m: { code?: string; reason?: KingdomClosedReason }) => {
      if (m?.code === "closed") {
        this.entry = null;
        this.joined = false;
        o.onClosed(m.reason ?? "deleted");
        return;
      }
      const code = (m?.code ?? "error") as KingdomErrorCode;
      if (code === "taken") this.dispose();
      o.onError(code);
    });
    this.keepalive = setInterval(() => {
      // пока тянем джойстик - повторяем намерение, иначе сервер сочтёт ввод брошенным
      if (this.lastSent.pw > 0 && Date.now() - this.lastSent.at > 400) this.sendInput(this.lastSent.ang, this.lastSent.pw);
    }, 400);
  }

  private enter(e: Entry) {
    this.entry = e;
    this.send(e);
  }

  private send(e: Entry) {
    if (e.test) this.socket.emit("te", [e.test, e.body]);
    else this.socket.emit(e.ev, e.body);
  }

  /** Административное наблюдение по билету из админ-панели; после обрыва повторяется тем же билетом, пока он жив. */
  observe(ticket: string) {
    this.enter({ ev: "ob", body: { ticket } });
  }

  /** «Глава 0»: личная учебная поляна (без сохранения в королевствах и без наград). Повторный вход открывает ту же. */
  training() {
    this.enter({ ev: "tn", body: {} });
  }
  trainingDone() {
    if (this.socket.connected) this.socket.emit("tnx");
  }

  /** Повторить пройденную главу в отдельной копии: ни наград, ни изменений в королевстве. */
  replay(chapter: number) {
    this.enter({ ev: "rp", body: { chapter } });
  }
  replayDone() {
    if (this.socket.connected) this.socket.emit("rpx");
  }

  /** Тестовые королевства (права проверяет сервер на каждом действии). */
  testCreate(skin: number, o: TestCreate) {
    this.enter({ ev: "kc", test: "create", body: { skin, ...o } });
  }
  testOpen(code: string, skin: number) {
    this.enter({ ev: "kk", test: "open", body: { skin, code } });
  }
  testJoin(code: string, skin: number) {
    this.enter({ ev: "kj", test: "join", body: { skin, code } });
  }

  /** Команда панели тестировщика; ответ сервера или `null`, если связи нет. */
  testCommand<T = unknown>(op: string, arg?: unknown): Promise<{ ok: boolean; error?: string; info?: T } | null> {
    if (!this.socket.connected || !this.joined) return Promise.resolve(null);
    return new Promise((res) => {
      const finish = (r: { ok: boolean; error?: string; info?: T } | null) => {
        clearTimeout(timer);
        this.testPending.delete(reloaded);
        res(r);
      };
      const reloaded = () => finish({ ok: true });
      const timer = setTimeout(() => finish(null), 8000);
      if (op !== "info") this.testPending.add(reloaded);
      this.socket.emit("tt", [op, arg], finish);
    });
  }

  /** Время и даты глав текущей комнаты. */
  chapterTimes(): Promise<ChapterTimes | null> {
    if (!this.socket.connected || !this.joined) return Promise.resolve(null);
    return new Promise((res) => {
      const timer = setTimeout(() => res(null), 8000);
      this.socket.emit("st", (r: { times: ChapterTimes }) => {
        clearTimeout(timer);
        res(r.times);
      });
    });
  }

  /** Новое королевство выбранного режима. */
  create(mode: "solo" | "coop", name: string) {
    this.enter({ ev: "kc", body: { mode, name } });
  }
  /** Продолжить конкретное сохранение. */
  open(code: string) {
    this.enter({ ev: "kk", body: { code } });
  }
  join(code: string) {
    this.enter({ ev: "kj", body: { code } });
  }

  private pending: { ang: number; pw: number } | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Намерение движения. Старт/стоп уходят сразу; изменения направления при движении - не чаще раза в 50 мс
   * (последнее значение не теряется: уходит отложенно). Так палец, ведущий джойстик на 60-120 Гц, не заваливает сокет.
   */
  sendInput(ang: number, pw: number) {
    if (!this.socket.connected || !this.joined) return;
    const now = Date.now();
    const urgent = pw === 0 || this.lastSent.pw === 0;
    const wait = 50 - (now - this.lastSent.at);
    if (!urgent && wait > 0) {
      this.queue(ang, pw, wait);
      return;
    }
    this.emitInput(ang, pw, now);
  }

  private queue(ang: number, pw: number, wait: number) {
    this.pending = { ang, pw };
    if (this.pendingTimer) return;
    this.pendingTimer = setTimeout(() => {
      this.pendingTimer = null;
      const p = this.pending;
      this.pending = null;
      if (p && this.socket.connected && this.joined) this.emitInput(p.ang, p.pw, Date.now());
    }, wait);
  }

  private emitInput(ang: number, pw: number, now: number) {
    this.pending = null;
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.lastSent = { ang, pw, at: now };
    this.socket.emit("i", [Math.round(ang * 1000) / 1000, Math.round(pw * 100) / 100]);
  }

  /** Достать/убрать меч. */
  equip(armed: boolean) {
    if (this.socket.connected && this.joined) this.socket.emit("q", armed);
  }

  torch(on: boolean) {
    if (this.socket.connected && this.joined) this.socket.emit("q", ["torch", on]);
  }

  /** Змах мечем (кнопка/пробіл). Кулдаун рахує сервер. */
  swing() {
    if (this.socket.connected && this.joined) this.socket.emit("z");
  }

  /** Оружие: 0 меч, 1 лук. */
  weapon(w: 0 | 1) {
    if (this.socket.connected && this.joined) this.socket.emit("wp", [w]);
  }

  /** Щит: поднять/опустить. */
  guard(on: boolean) {
    if (this.socket.connected && this.joined) this.socket.emit("gd", [on]);
  }

  /** VIP-крылья: надеть/снять, взлёт, посадка (VIP проверяет сервер). */
  wings(op: "on" | "off" | "up" | "down") {
    if (this.socket.connected && this.joined) this.socket.emit("wg", [op]);
  }

  /** Попугай: снять (`false`) или вернуть (`true`). */
  parrotWear(on: boolean) {
    if (this.socket.connected && this.joined) this.socket.emit("pt", [on]);
  }

  /** Автодобыча (настройка игрока) и ручной удар по ресурсу. */
  autoGather(on: boolean) {
    if (this.socket.connected && this.joined) this.socket.emit("ag", [on]);
  }

  gather() {
    if (this.socket.connected && this.joined) this.socket.emit("gt");
  }

  /** Действие со зданием (склад/дом/кузница/улучшение). Все проверки и расчёты - на сервере. */
  use(site: number, op: string, a?: string | number, b?: string | number) {
    if (!this.socket.connected || !this.joined) return;
    const m: (string | number)[] = [site, op];
    if (a !== undefined) m.push(a);
    if (b !== undefined) m.push(b);
    this.socket.emit("u", m);
  }

  /** Выбросить из рюкзака: код ресурса (или «*» - всё), сколько (0 - весь ресурс). Всё проверяет сервер. */
  drop(code: string, n = 0) {
    if (this.socket.connected && this.joined) this.socket.emit("dr", n > 0 ? [code, n] : [code]);
  }

  /** Сесть в лодку / выйти на берег (сервер сам решает по положению). */
  board() {
    if (this.socket.connected && this.joined) this.socket.emit("bd");
  }

  /** Телега: строка (seat/drive/swap/pack) или ["put"|"take", код ("*" - всё), сколько]. "take" - со 2-го уровня; всё проверяет сервер. */
  /** Поручение помощнику; `amount` - сколько доставить, 0 - без ограничения. */
  helper(order: string, amount: number) {
    if (this.socket.connected && this.joined) this.socket.emit("hl", [order, amount]);
  }

  cart(action: "seat" | "drive" | "swap" | "pack" | ["put" | "take", string, number?]) {
    if (this.socket.connected && this.joined) this.socket.emit("ct", action);
  }

  /** Переносной сундук: ["pick", id], ["place"], ["put"|"take", id, код ("*" - всё), сколько]. */
  chest(action: ["pick", number] | ["place", number?] | ["up", number, number] | ["put" | "take", number, string, number?]) {
    if (this.socket.connected && this.joined) this.socket.emit("cb", action);
  }

  /** Рыбалка: бросить / подсечь / смотать (сервер решает по состоянию). */
  /** Шейный колокольчик: надеть/снять, позвонить, попросить напарника подать сигнал. */
  neckBell(op: "wear" | "ring" | "ask", on?: boolean) {
    if (this.socket.connected && this.joined) this.socket.emit("nb", on === undefined ? [op] : [op, on]);
  }

  fish() {
    if (this.socket.connected && this.joined) this.socket.emit("fs");
  }

  /** Этап 3В: открыть клетки зоны, посадить/высадить жителей из лодки, стричь жителя. */
  freeCells() {
    if (this.socket.connected && this.joined) this.socket.emit("fr");
  }

  /** Костёр и казан: b построить, l зажечь/потушить [id, 1|0], w дрова [id, n], p казан [id, 1|0], c варить [id, рецепт], x отменить, t забрать, s сесть/встать, r убрать. */
  /** Танец (1), гитара (2), флейта (3); 0 - прекратить. */
  funAct(kind: number, tune: number) {
    if (this.socket.connected && this.joined) this.socket.emit("fa", [kind, tune]);
  }

  /** Ковёр-самолёт: call, join, decline, land, pass, accept, deny. */
  carpet(op: string) {
    if (this.socket.connected && this.joined) this.socket.emit("fc", [op]);
  }

  /** Зимний сезон: ель, сани, лыжи, снежки, украшения (см. winter/state.ts). */
  winter(op: string, arg: number | string = 0) {
    if (this.socket.connected && this.joined) this.socket.emit("wn", [op, arg]);
  }

  camp(op: string, id?: number, arg?: number) {
    if (this.socket.connected && this.joined) this.socket.emit("cf", id === undefined ? [op] : arg === undefined ? [op, id] : [op, id, arg]);
  }

  /** Интерьерная зона (шахта): войти, выйти, осмотреть точку. Сервер проверяет дальность и состояние. */
  /** Алмазные врата: `look` - осмотреть, `put` - вставить найденный ключ. */
  secretGate(op: "look" | "put") {
    if (this.socket.connected && this.joined) this.socket.emit("sg", [op]);
  }

  zoneEnter(zone: number) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["enter", zone]);
  }

  zoneExit() {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["exit"]);
  }

  /** Шторм главы 11: взяться за работу на палубе. */
  stormTask(id: number) {
    this.ship("storm", id);
  }

  /** Брама и лабиринт Варрена (глава 13). */
  /** Действия в глубинах (глава 16). */
  deep(op: string) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["deep", op]);
  }

  /** Действия в затопленном храме (глава 15). */
  oath(op: string) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["oath", op]);
  }

  /** Действия на болоте (глава 14). */
  swamp(op: string) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["swamp", op]);
  }

  warren(op: string) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["warren", op]);
  }

  /** Кафе в Варрене: дверь, кухня, зал и отплытие домой. */
  /** Принять приглашение кроликов (старые сохранения после 50-й подглавы). */
  acceptInvite() {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["invite"]);
  }

  /** «Идти дальше» после финала, изменившего территорию. */
  goOnward() {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["onward"]);
  }

  cafe(op: string) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["cafe", op]);
  }

  zoneInspect(point: number) {
    if (this.socket.connected && this.joined) this.socket.emit("zn", ["inspect", point]);
  }

  /** Королевство курочек: передать королю ресурс (`w`, `s`, `f`, `i`) со склада, начать ремонт постройки, начать оборону. Сервер проверяет всё. */
  henGive(res: string, n: number) {
    if (this.socket.connected && this.joined) this.socket.emit("hn", ["give", res, n]);
  }

  henFix(id: number) {
    if (this.socket.connected && this.joined) this.socket.emit("hn", ["fix", id]);
  }

  henStart() {
    if (this.socket.connected && this.joined) this.socket.emit("hn", ["start"]);
  }

  /** Сделка с курочками за слитки: `buy`/`sell`, id товара, число партий. Сервер перепроверяет всё. */
  trade(op: "buy" | "sell", id: number, qty: number) {
    if (this.socket.connected && this.joined) this.socket.emit("tr", [op, id, qty]);
  }

  /** Древний остров: `read` (точка), `clear` (валун), `gear` (шестерня), `place`, `turn` (диск), `decipher`, `open`. Сервер проверяет всё. */
  ancient(op: string, id?: number) {
    if (this.socket.connected && this.joined) this.socket.emit("an", id === undefined ? [op] : [op, id]);
  }

  ferry() {
    if (this.socket.connected && this.joined) this.socket.emit("ld");
  }

  shear(id: number) {
    if (this.socket.connected && this.joined) this.socket.emit("sr", [id]);
  }

  /** Эмоция над овечкой (номер из EMOTE_NAMES; паузу проверяет сервер). */
  emote(id: number) {
    if (this.socket.connected && this.joined) this.socket.emit("em", [id]);
  }

  /** Набор текста: 0 стоп, 1 точки, 2 живой текст (только если автор сам включил). */
  typing(mode: 0 | 1 | 2, text = "") {
    if (this.socket.connected && this.joined) this.socket.emit("ty", mode === 2 ? [2, text.slice(0, 250)] : [mode]);
  }

  /** Сообщение чата (до 250 знаков; лимиты и чистку делает сервер). */
  chat(text: string) {
    if (this.socket.connected && this.joined) this.socket.emit("ch", text.slice(0, 250));
  }

  /** Применить купленное и надетый скин без перезахода. */
  refreshPerks() {
    if (this.socket.connected && this.joined) this.socket.emit("pk", {});
  }

  /** Что сказал мой попугай - для напарника. */
  parrot(data: (string | number)[]) {
    if (this.socket.connected && this.joined) this.socket.emit("pr", data);
  }

  /** Сюжетный диалог закрыт: сервер запоминает (идемпотентно), чтобы не показывать его снова после переподключения. */
  seeDialog(id: number) {
    if (this.socket.connected && this.joined) this.socket.emit("dg", [id]);
  }

  /** Действие главы 10 («give», «study», «mark», «site», «plan», дальше верфь и корабль). Ответ - `ex` или отказ `ue`. */
  expedition(op: string, arg?: number | string) {
    if (this.socket.connected && this.joined) this.socket.emit("ex", arg === undefined ? [op] : [op, arg]);
  }

  /** Управление кораблём: `helm`, `unhelm`, `pass`, `anchor`, `sail`, `dock`, `cast`, `gw` (у части есть аргумент 0/1). Отказ - `ue`. */
  ship(op: string, arg?: number | string) {
    if (this.socket.connected && this.joined) this.socket.emit("sh", arg === undefined ? [op] : [op, arg]);
  }

  /** «Начать заново»: `ask` с областью `c` (подглава) или `b` (большая глава); `yes`/`no` - ответ партнёра; `cancel` - отозвать. */
  restart(op: "ask" | "yes" | "no" | "cancel", scope?: "c" | "b") {
    if (this.socket.connected && this.joined) this.socket.emit("rt", scope ? [op, scope] : [op]);
  }

  /** Игрок увидел уведомление о новом блоке кампании: сервер запоминает (идемпотентно), больше не покажет. */
  ackCampaign(id: number) {
    if (this.socket.connected && this.joined) this.socket.emit("cba", [id]);
  }

  /** Съесть плод из рюкзака (a/p/b): лечит. */
  eat(code: string) {
    if (this.socket.connected && this.joined) this.socket.emit("y", code);
  }

  /** Сигнал голосового чата напарнику (offer/answer/ICE/hello/bye). Аудио через сокет не идёт. */
  sendVoice(payload: VoicePayload) {
    if (this.socket.connected && this.joined) this.socket.emit("vs", payload);
  }

  leave() {
    this.joined = false;
    this.entry = null;
    this.socket.emit("x");
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.keepalive) clearInterval(this.keepalive);
    if (this.pendingTimer) clearTimeout(this.pendingTimer);
    this.socket.emit("x");
    this.socket.disconnect();
    if (this.o.traffic) {
      this.socket.offAny?.(this.o.traffic.incoming);
      this.socket.offAnyOutgoing?.(this.o.traffic.outgoing);
    }
  }
}
