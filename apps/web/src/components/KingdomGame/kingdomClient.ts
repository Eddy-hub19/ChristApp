import createSocket from "socket.io-client";
import { getSocketPath } from "@/lib/apiBase";
import type { SnapshotMsg, WelcomeMsg } from "./kingdomWorld";

export type KingdomErrorCode = "full" | "busy" | "notfound" | "skin" | "taken" | "error" | "connect";
type Sock = ReturnType<typeof createSocket>;

export interface KingdomClientOpts {
  url: string;
  token: string;
  onWelcome: (w: WelcomeMsg, reconnected: boolean) => void;
  onSnapshot: (s: SnapshotMsg) => void;
  onPartner: (m: { i: number; name?: string; skin?: number; online: boolean }) => void;
  onReward: (r: { chapter: number; rubies: number; balance: number }) => void;
  onError: (code: KingdomErrorCode) => void;
  /** Связь оборвалась/вернулась: UI показывает «Переподключаемся…». */
  onLink: (up: boolean) => void;
}

type Entry = { ev: "kc" | "kk" | "kj"; body: { skin: number; code?: string } };

/** Тонкий клиент `/kingdom`: вход, ввод [угол, сила] (с keepalive), автоповтор входа после обрыва. Состояние мира - в KingdomWorld. */
export class KingdomClient {
  private socket: Sock;
  private entry: Entry | null = null;
  private joined = false;
  private disposed = false;
  private lastSent = { ang: 0, pw: 0, at: 0 };
  private keepalive: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly o: KingdomClientOpts) {
    const s = createSocket(o.url, {
      path: getSocketPath(),
      auth: { token: o.token },
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 400,
      reconnectionDelayMax: 2000,
    });
    this.socket = s;
    s.on("connect", () => {
      o.onLink(true);
      // обрыв посреди игры: повторяем тот же вход, сервер вернёт ту же овечку
      if (this.entry && this.joined) s.emit(this.entry.ev, this.entry.body);
    });
    s.on("disconnect", () => o.onLink(false));
    s.on("connect_error", () => o.onError("connect"));
    s.on("w", (w: WelcomeMsg) => {
      const re = this.joined;
      this.joined = true;
      o.onWelcome(w, re);
    });
    s.on("s", (m: SnapshotMsg) => o.onSnapshot(m));
    s.on("pj", (m: Parameters<KingdomClientOpts["onPartner"]>[0]) => o.onPartner(m));
    s.on("r", (m: Parameters<KingdomClientOpts["onReward"]>[0]) => o.onReward(m));
    s.on("e", (m: { code?: string }) => {
      const code = (m?.code ?? "error") as KingdomErrorCode;
      if (code === "taken") this.dispose();
      o.onError(code);
    });
    this.keepalive = setInterval(() => {
      // пока тянем джойстик - повторяем намерение, иначе сервер сочтёт ввод брошенным
      if (this.lastSent.pw > 0 && Date.now() - this.lastSent.at > 400) this.sendInput(this.lastSent.ang, this.lastSent.pw, true);
    }, 400);
  }

  private enter(e: Entry) {
    this.entry = e;
    this.socket.emit(e.ev, e.body);
  }

  create(skin: number) {
    this.enter({ ev: "kc", body: { skin } });
  }
  resume(skin: number) {
    this.enter({ ev: "kk", body: { skin } });
  }
  join(code: string, skin: number) {
    this.enter({ ev: "kj", body: { skin, code } });
  }

  /** Намерение движения. Шлём при изменении (не чаще ~20/с) и как keepalive. */
  sendInput(ang: number, pw: number, force = false) {
    if (!this.socket.connected || !this.joined) return;
    const now = Date.now();
    if (!force && now - this.lastSent.at < 50) return;
    this.lastSent = { ang, pw, at: now };
    this.socket.emit("i", [Math.round(ang * 1000) / 1000, Math.round(pw * 100) / 100]);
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
    this.socket.emit("x");
    this.socket.disconnect();
  }
}
