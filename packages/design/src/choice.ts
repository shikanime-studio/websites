/** Something chosen once for all apps, and shown by the page that is open. */
export interface Choice<T> {
  /** What the page shows. */
  current: () => T;
  /** Puts it on the page, without telling anyone. */
  show: (value: T) => void;
  /** What was chosen last, in any app. Nothing, if nothing was. */
  chosen: () => T | undefined;
}

/**
 * Keeps the page to what was chosen last. Another app or tab may have changed
 * it, and the browser's back button may show a page as it was before.
 */
export function followChoice<T>({ current, show, chosen }: Choice<T>) {
  const listeners = new Set<() => void>();
  let first: { value: T } | undefined;
  const put = (value: T) => {
    first ??= { value: current() };
    show(value);
  };
  const tell = () => {
    for (const listener of listeners) listener();
  };
  const follow = () => {
    const last = chosen();
    if (last === undefined || last === current()) return;
    put(last);
    tell();
  };
  return {
    /**
     * What the server wrote. React takes up a page in parts, and each has to
     * match it, also when the first one has already caught up.
     */
    written: (): T => (first ? first.value : current()),
    set(value: T) {
      put(value);
      tell();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        window.addEventListener("pageshow", follow);
        document.addEventListener("visibilitychange", follow);
      }
      follow();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        window.removeEventListener("pageshow", follow);
        document.removeEventListener("visibilitychange", follow);
      };
    },
  };
}
