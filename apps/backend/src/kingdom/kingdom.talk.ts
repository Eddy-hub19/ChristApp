/** Диалоги, которые запускают сюжетные зоны: зона -> точка (осмотрена) или -1 (первый перенос в зону) -> id диалога (kingdom.config.ts DIALOGS). */
export const STORY_TALK: Record<number, Record<number, number>> = {
  4: { [-1]: 16, 5: 17, 29: 18 },
  5: { [-1]: 19, 6: 20, 29: 21 },
};
