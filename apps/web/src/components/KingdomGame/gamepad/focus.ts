/** Навигация геймпадом по обычным элементам интерфейса: без виртуального курсора, нажатие уходит в те же обработчики. */
export type Dir = "up" | "down" | "left" | "right";

const SCOPES = '[data-pad-scope], [aria-modal="true"], dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"]';
const ITEMS = 'button, a[href], input, select, textarea, summary, [role="button"], [role="tab"], [tabindex]:not([tabindex="-1"]):not([role="application"]):not([role="group"])';

const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden";
};

/** Верхнее окно игры; null - открыт только игровой экран. */
export function topScope(): HTMLElement | null {
  const list = [...document.querySelectorAll<HTMLElement>(SCOPES)].filter((el) => !el.hasAttribute("data-pad-passive") && el.closest("[data-kg-root]") && visible(el));
  return list.at(-1) ?? null;
}

export function itemsOf(scope: ParentNode): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>(ITEMS)].filter((el) => !(el as HTMLButtonElement).disabled && !el.closest("[data-pad-skip]") && visible(el));
}

export const focused = () => document.querySelector<HTMLElement>("[data-pad-focus]");

export function focusEl(el: HTMLElement | null) {
  const old = focused();
  if (old === el) return;
  old?.removeAttribute("data-pad-focus");
  if (!el) return;
  el.setAttribute("data-pad-focus", "");
  el.focus({ preventScroll: true });
  if (!el.closest("[data-pad-map]")) el.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Ближайший элемент в направлении стика. Ползунки и списки на «влево/вправо» меняют значение. */
export function move(scope: HTMLElement, dir: Dir) {
  const list = itemsOf(scope);
  const cur = focused();
  if (!cur || !scope.contains(cur)) return focusEl(list[0] ?? null);
  const side = dir === "left" ? -1 : dir === "right" ? 1 : 0;
  if (side && cur instanceof HTMLInputElement && cur.type === "range") return step(cur, side);
  if (side && cur instanceof HTMLSelectElement) return cycle(cur, side);
  const a = cur.getBoundingClientRect();
  const horizontal = !!side;
  const sign = dir === "right" || dir === "down" ? 1 : -1;
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const main = (horizontal ? dx : dy) * sign;
    const cross = Math.abs(horizontal ? dy : dx);
    if (main <= 2) continue;
    const s = main + cross * 2.5;
    if (s < score) {
      score = s;
      best = el;
    }
  }
  if (best) focusEl(best);
}

// React слушает родные события: значение ставим через родной сеттер, иначе onChange не сработает
function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLSelectElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
function step(el: HTMLInputElement, side: number) {
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const by = Math.max(Number(el.step) || 1, (max - min) / 20);
  setValue(el, String(Math.min(max, Math.max(min, Number(el.value) + side * by))));
}
function cycle(el: HTMLSelectElement, side: number) {
  const n = el.options.length;
  if (n) setValue(el, el.options[(el.selectedIndex + side + n) % n].value);
}

/** «Нажать»: часть кнопок игры слушает pointerdown/up, остальные - click. */
export function activate(el: HTMLElement) {
  if (el instanceof HTMLSelectElement) return cycle(el, 1);
  if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range"].includes(el.type))) {
    el.focus();
    el.click();
    return;
  }
  const at = { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: "mouse" };
  el.dispatchEvent(new PointerEvent("pointerdown", at));
  el.dispatchEvent(new PointerEvent("pointerup", at));
  // detail=1: «клик от клавиатуры» (detail=0) некоторые кнопки обрабатывают второй раз
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
}

export function switchTab(scope: HTMLElement, side: number) {
  const tabs = [...scope.querySelectorAll<HTMLElement>('[role="tab"]')].filter(visible);
  if (!tabs.length) return;
  const i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
  const next = tabs[(i + side + tabs.length) % tabs.length];
  activate(next);
  focusEl(next);
}

export function scroll(scope: HTMLElement, dy: number) {
  const scrollable = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY);
  let el: HTMLElement | null = focused();
  while (el && scope.contains(el) && !scrollable(el)) el = el.parentElement;
  const target = el && scope.contains(el) ? el : [scope, ...scope.querySelectorAll<HTMLElement>("*")].find(scrollable);
  target?.scrollBy(0, dy);
}

/** Кнопка «закрыть/отмена» окна; в лобби крестик закрывает всю игру, поэтому там только явно помеченные. */
export function closeButton(scope: HTMLElement): HTMLElement | null {
  const marked = scope.querySelector<HTMLElement>("[data-pad-back]");
  if (marked) return marked;
  if (scope.hasAttribute("data-pad-scope")) return null;
  return scope.querySelector("svg.lucide-x")?.closest<HTMLElement>("button") ?? null;
}
