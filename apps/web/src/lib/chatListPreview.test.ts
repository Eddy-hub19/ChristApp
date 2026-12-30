import { describe, expect, it } from "vitest";
import { chatListPreview } from "./chatListPreview";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import ua from "../../messages/ua.json";

const t = (messages: typeof ru) => (key: string) => (messages.chatShared as unknown as Record<string, string>)[key];
const invite = { content: "[[kingdom-invite:ABC234]]", type: "TEXT" };

describe("chatListPreview", () => {
  it("приглашение в королевство - на языке читающего", () => {
    expect(chatListPreview(invite, t(ru), "Вы", false)).toBe("🏰 Приглашение в королевство");
    expect(chatListPreview(invite, t(ua), "Ви", false)).toBe("🏰 Запрошення в королівство");
    expect(chatListPreview(invite, t(en), "You", false)).toBe("🏰 Kingdom invitation");
  });

  it("обычный текст не переводится; отправитель и «Вы» добавляются", () => {
    const text = { content: "Запрошення  в королівство", type: "TEXT", sender: "Anna", own: true };
    expect(chatListPreview(text, t(en), "You", false)).toBe("You: Запрошення в королівство");
    expect(chatListPreview(text, t(en), "You", true)).toBe("Anna: Запрошення в королівство");
  });
});
