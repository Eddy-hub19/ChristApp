/**
 * Якорь к низу для прокручиваемого списка (чат): когда высота контейнера меняется (клавиатура открылась/закрылась, появилась
 * плашка), расстояние от последнего сообщения до низа остаётся прежним - сообщения «уезжают» вместе с полем ввода, как в Telegram.
 * Логика вынесена из ChatWindow, чтобы её можно было проверять тестами (в том числе в настоящем браузере).
 */

/** Новый scrollTop, при котором расстояние до низа равно distance (не меньше 0). */
export function anchoredScrollTop(scrollHeight: number, clientHeight: number, distance: number): number {
  return Math.max(0, scrollHeight - clientHeight - distance);
}

type ScrollBox = Pick<HTMLElement, "scrollHeight" | "scrollTop" | "clientHeight" | "addEventListener" | "removeEventListener">;
type ResizeObserverLike = new (cb: () => void) => { observe(el: Element): void; disconnect(): void };

/**
 * Включает якорение для контейнера. Возвращает функцию отключения.
 * RO можно подменить (тесты); по умолчанию используется глобальный ResizeObserver, без него якорение просто не включается.
 */
export function anchorToBottom(container: ScrollBox & Element, RO?: ResizeObserverLike): () => void {
  const Observer = RO ?? (typeof ResizeObserver !== "undefined" ? (ResizeObserver as unknown as ResizeObserverLike) : undefined);
  if (!Observer) return () => {};

  const distanceFromBottom = () => container.scrollHeight - container.scrollTop - container.clientHeight;
  let lastDistance = distanceFromBottom();
  let lastHeight = container.clientHeight;

  let ownScroll = false;
  const onScroll = () => {
    // События scroll от нашей же правки scrollTop не нужны: расстояние и так равно lastDistance.
    if (ownScroll) {
      ownScroll = false;
      return;
    }
    // Высота уже изменилась, а якорь ещё не отработал (анимация клавиатуры): сейчас «расстояние» временное, запоминать нельзя.
    if (container.clientHeight !== lastHeight) return;
    lastDistance = distanceFromBottom();
  };
  container.addEventListener("scroll", onScroll, { passive: true } as AddEventListenerOptions);

  const observer = new Observer(() => {
    const height = container.clientHeight;
    if (height === lastHeight) return;
    lastHeight = height;
    const top = anchoredScrollTop(container.scrollHeight, height, lastDistance);
    if (Math.abs(top - container.scrollTop) > 0.5) {
      ownScroll = true;
      container.scrollTop = top;
    }
  });
  observer.observe(container);

  return () => {
    container.removeEventListener("scroll", onScroll);
    observer.disconnect();
  };
}
