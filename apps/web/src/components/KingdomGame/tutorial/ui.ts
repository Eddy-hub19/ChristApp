import type { Text } from "./types";

const L = (ru: string, ua: string, en: string): Text => ({ ru, ua, en });

export const UI = {
  book: L("Обучение", "Навчання", "Tutorials"),
  lesson: L("Обучение", "Навчання", "Lesson"),
  short: L("Учёба", "Навчання", "Learn"),
  back: L("Назад", "Назад", "Back"),
  next: L("Далее", "Далі", "Next"),
  ok: L("Понятно", "Зрозуміло", "Got it"),
  doIt: L("Выполни действие", "Виконай дію", "Do the action"),
  skip: L("Пропустить обучение", "Пропустити навчання", "Skip tutorial"),
  skipThis: L("Только этот урок", "Лише цей урок", "Just this lesson"),
  skipIntro: L("Всё вводное обучение", "Усе вступне навчання", "The whole introduction"),
  skipAll: L("Больше не подсказывать", "Більше не підказувати", "No more hints"),
  cancel: L("Отмена", "Скасувати", "Cancel"),
  close: L("Закрыть", "Закрити", "Close"),
  hints: L("Подсказки наставника", "Підказки наставника", "Mentor hints"),
  on: L("Вкл", "Увімк", "On"),
  off: L("Выкл", "Вимк", "Off"),
  step: L("Шаг", "Крок", "Step"),
  done: L("пройдено", "пройдено", "done"),
  skipped: L("пропущено", "пропущено", "skipped"),
  empty: L("Уроки появятся, когда откроются новые возможности.", "Уроки з'являться, коли відкриються нові можливості.", "Lessons appear as you unlock new things."),
  chapter0: L("Глава 0 · Первые шаги", "Глава 0 · Перші кроки", "Chapter 0 · First steps"),
  toChapter1: L("Начать главу 1", "Почати главу 1", "Start chapter 1"),
  expand: L("Показать подсказку", "Показати підказку", "Show hint"),
  hide: L("Свернуть", "Згорнути", "Minimise"),
  tester: L("Обучение (тест)", "Навчання (тест)", "Tutorials (test)"),
  reset: L("Сбросить прогресс", "Скинути прогрес", "Reset progress"),
  run: L("Запустить", "Запустити", "Run"),
  skipStep: L("Следующий шаг", "Наступний крок", "Next step"),
  prevStep: L("Предыдущий шаг", "Попередній крок", "Previous step"),
} as const;

export const langOf = (locale: string): "ru" | "ua" | "en" => (locale === "ua" || locale === "uk" ? "ua" : locale === "en" ? "en" : "ru");
