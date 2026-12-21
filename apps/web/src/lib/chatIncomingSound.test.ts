import { beforeEach, describe, expect, it } from "vitest";
import { INCOMING_SOUND_GAP_MS, resetIncomingSoundState, shouldPlayIncoming, type IncomingInput } from "./chatIncomingSound";

const base: IncomingInput = { id: "m1", createdAt: new Date(1_000_000).toISOString(), own: false, viewingRoom: false, visible: true, enabled: true, notificationsDenied: false };
const T = 1_000_500;

describe("звук входящего сообщения мессенджера", () => {
  beforeEach(resetIncomingSoundState);

  it("играет на чужое новое сообщение", () => {
    expect(shouldPlayIncoming(base, T)).toBe(true);
  });
  it("не играет на свои, в открытой переписке, в фоне, при выключенном звуке и запрете уведомлений", () => {
    expect(shouldPlayIncoming({ ...base, id: "a", own: true }, T)).toBe(false);
    expect(shouldPlayIncoming({ ...base, id: "b", viewingRoom: true }, T)).toBe(false);
    expect(shouldPlayIncoming({ ...base, id: "c", visible: false }, T)).toBe(false);
    expect(shouldPlayIncoming({ ...base, id: "d", enabled: false }, T)).toBe(false);
    expect(shouldPlayIncoming({ ...base, id: "e", notificationsDenied: true }, T)).toBe(false);
  });
  it("повтор того же сообщения (второй сокет, reconnect) не даёт второго звука", () => {
    expect(shouldPlayIncoming(base, T)).toBe(true);
    expect(shouldPlayIncoming(base, T + 5000)).toBe(false);
  });
  it("старые сообщения (история, синхронизация) не звучат", () => {
    expect(shouldPlayIncoming({ ...base, id: "old", createdAt: new Date(0).toISOString() }, T)).toBe(false);
  });
  it("серия сообщений не накладывает звуки", () => {
    expect(shouldPlayIncoming({ ...base, id: "s1" }, T)).toBe(true);
    expect(shouldPlayIncoming({ ...base, id: "s2" }, T + 100)).toBe(false);
    expect(shouldPlayIncoming({ ...base, id: "s3" }, T + INCOMING_SOUND_GAP_MS + 10)).toBe(true);
  });
});
