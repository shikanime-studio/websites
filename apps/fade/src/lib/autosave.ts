export interface Autosave<A> {
  /** Save this value once changes pause; it replaces one still waiting. */
  schedule: (key: string, value: A) => void;
  /** Save what is waiting now, such as before leaving the photo or the page. */
  flush: () => void;
}

/**
 * Debounced saving. One value can wait at a time: scheduling another key saves
 * the first, so switching photos never drops an edit.
 */
export function createAutosave<A>(
  save: (key: string, value: A) => void,
  delay: number,
): Autosave<A> {
  let waiting: { key: string; value: A } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    clearTimeout(timer);
    const next = waiting;
    waiting = null;
    if (next) save(next.key, next.value);
  };

  return {
    schedule: (key, value) => {
      if (waiting && waiting.key !== key) flush();
      waiting = { key, value };
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush,
  };
}
