import { NEEDS, RES_OK, RES_WOUNDED } from "./kingdomMap";

/** 8 цветов шерсти жителей: цвет и имя постоянны для id (чистые функции, на сервере не хранятся). */
/** Цвета берём у бесплатных скинов овечек: номер скина и цвет шерсти для плашки в панели. */
export const WOOL_SKINS = [0, 1, 2, 3, 4, 5, 11, 0] as const;
export const WOOL_COLORS = ["#f6f1e7", "#f7c6d3", "#bcd8f5", "#fbe69a", "#bfeacb", "#d9c8f2", "#f9c89a", "#fff3df"] as const;
export const WOOL_NAMES = ["white", "pink", "blue", "yellow", "green", "lilac", "peach", "cream"] as const;
export const residentColor = (id: number): number => ((id * 5 + 3) >>> 0) % WOOL_COLORS.length;

const NAMES_RU = ["Ася", "Бим", "Веся", "Гоша", "Дуся", "Ёжка", "Жужа", "Зоя", "Ися", "Кузя", "Лиля", "Мося", "Ника", "Оля", "Пуша", "Роза", "Сима", "Тоша", "Уля", "Фима", "Хоня", "Цып", "Чара", "Шура", "Юла", "Яся", "Белка", "Милка", "Снежа", "Тучка", "Облако", "Пенка"];
const NAMES_UA = ["Ася", "Бім", "Веся", "Гоша", "Дуся", "Їжка", "Жужа", "Зоя", "Іся", "Кузя", "Ліля", "Мося", "Ніка", "Оля", "Пуша", "Роза", "Сіма", "Тоша", "Уля", "Фіма", "Хоня", "Ципа", "Чара", "Шура", "Юла", "Яся", "Білка", "Мілка", "Сніжа", "Хмарка", "Хмаринка", "Пінка"];
const NAMES_EN = ["Ada", "Bim", "Cleo", "Dot", "Echo", "Fig", "Gus", "Hazel", "Ivy", "Jam", "Kit", "Lulu", "Mo", "Nell", "Olive", "Pip", "Quin", "Rue", "Sunny", "Tuck", "Uma", "Vee", "Wren", "Yuki", "Zed", "Fluff", "Cloud", "Daisy", "Biscuit", "Maple", "Poppy", "Woolly"];

/** Имя по id и языку интерфейса ('ru' | 'ua'/'uk' | иначе en); один id всегда даёт одно имя. */
export function residentName(id: number, locale: string): string {
  const list = locale === "ru" ? NAMES_RU : locale === "ua" || locale === "uk" ? NAMES_UA : NAMES_EN;
  return list[(id * 7 + 5) % list.length];
}

/** Настроение по потребностям и здоровью: код эмоции для иконки и подписи. */
export type Mood = "happy" | "ok" | "hungry" | "thirsty" | "hurt";
export function moodOf(r: { st: number; hp: number; food: number; water: number }, hpMax: number): Mood {
  if (r.st === RES_WOUNDED || r.hp < hpMax * 0.5) return "hurt";
  if (r.water < NEEDS.low) return "thirsty";
  if (r.food < NEEDS.low) return "hungry";
  if (r.food < NEEDS.hungry || r.water < NEEDS.thirsty) return "ok";
  return r.st === RES_OK ? "happy" : "ok";
}
export const MOOD_EMOJI: Record<Mood, string> = { happy: "😊", ok: "🙂", hungry: "🍞", thirsty: "💧", hurt: "🩹" };
