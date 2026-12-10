/** Відносний текст «був у мережі» для списку чатів (без next-intl — передавайте готові рядки з `t`). */
export function formatLastSeenRelative(
  iso: string,
  nowMs: number,
  labels: {
    /** Менше хвилини тому — без секунд, як у Telegram: «щойно». */
    justNow: () => string;
    minutes: (n: number) => string;
    hours: (n: number) => string;
    days: (n: number) => string;
  },
): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) {
    return "";
  }
  const diffMs = Math.max(0, nowMs - t);
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) {
    return labels.justNow();
  }
  const min = Math.floor(sec / 60);
  if (min < 60) {
    return labels.minutes(Math.max(1, min));
  }
  const hours = Math.floor(min / 60);
  if (hours < 24) {
    return labels.hours(Math.max(1, hours));
  }
  const days = Math.floor(hours / 24);
  return labels.days(Math.max(1, days));
}

/**
 * Точное «был(а) в сети» для личных чатов: «сегодня в 14:30», «вчера в 14:30», «12 мар в 14:30».
 * Меньше минуты - как в списке: «только что». Время и дата - по часовому поясу устройства.
 */
export function formatLastSeenExact(
  iso: string,
  nowMs: number,
  locale: string,
  labels: {
    justNow: () => string;
    today: (time: string) => string;
    yesterday: (time: string) => string;
    onDate: (date: string, time: string) => string;
  },
): string {
  const at = new Date(iso);
  const ts = at.getTime();
  if (Number.isNaN(ts)) return "";
  if (nowMs - ts < 60_000) return labels.justNow();
  const tag = locale === "ua" ? "uk" : locale;
  const time = new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit" }).format(at);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(new Date(nowMs)) - startOfDay(at)) / 86_400_000);
  if (dayDiff <= 0) return labels.today(time);
  if (dayDiff === 1) return labels.yesterday(time);
  const sameYear = at.getFullYear() === new Date(nowMs).getFullYear();
  const date = new Intl.DateTimeFormat(tag, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }).format(at);
  return labels.onDate(date, time);
}
