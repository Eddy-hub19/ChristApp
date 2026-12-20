import { Kurale } from "next/font/google";

/** Заголовок на вывеске лобби: поддерживает кириллицу, подгружается самим Next (без внешних запросов в браузере). */
export const kingdomTitleFont = Kurale({
  variable: "--kingdom-title-font",
  subsets: ["latin", "cyrillic"],
  weight: "400",
  display: "swap",
});
