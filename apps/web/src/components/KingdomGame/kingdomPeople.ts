import { NEEDS, RES_OK, RES_WOUNDED } from "./kingdomMap";

/** 8 цветов шерсти жителей: цвет и имя постоянны для id (чистые функции, на сервере не хранятся). */
export const WOOL_COLORS = ["#f4f1ea", "#e9d9b0", "#d9a86c", "#b97d4a", "#8a8d96", "#f0b6c4", "#bcd8ee", "#c8b6e6"] as const;
export const WOOL_NAMES = ["white", "cream", "sand", "brown", "grey", "pink", "blue", "lilac"] as const;
export const residentColor = (id: number): number => ((id * 5 + 3) >>> 0) % WOOL_COLORS.length;

const NAMES_RU = ["Ася", "Бим", "Веся", "Гоша", "Дуся", "Ёжка", "Жужа", "Зоя", "Ися", "Кузя", "Лиля", "Мося", "Ника", "Оля", "Пуша", "Роза", "Сима", "Тоша", "Уля", "Фима", "Хоня", "Цып", "Чара", "Шура", "Юла", "Яся", "Белка", "Милка", "Снежа", "Тучка", "Облако", "Пенка"];
const NAMES_UA = ["Ася", "Бим", "Веся", "Гоша", "Дуся", "Їжа", "Жужа", "Зоя", "Ісик", "Кузя", "Ліля", "Мося", "Ніка", "Оля", "Пуша", "Роза", "Сіма", "Тоша", "Уля", "Фіма", "Хоня", "Цап", "Чара", "Шура", "Юла", "Яся", "Білка", "Мілка", "Сніжа", "Хмарка", "Тучка", "Пінка"];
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
