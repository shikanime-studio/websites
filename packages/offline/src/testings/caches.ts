import type { PageCache, PageCaches } from "../worker";

/** The caches of a browser on a page of `origin`, in memory. */
export function makeCaches(origin: string): PageCaches {
  const caches = new Map<string, PageCache>();
  const makeCache = (): PageCache => {
    const kept = new Map<string, Response>();
    const nameOf = (asked: Request | string) =>
      typeof asked === "string" ? new URL(asked, origin).href : asked.url;
    return {
      match: (asked) => Promise.resolve(kept.get(nameOf(asked))?.clone()),
      put: (asked, answer) => {
        kept.set(nameOf(asked), answer);
        return Promise.resolve();
      },
      keys: () =>
        Promise.resolve(Array.from(kept.keys(), (url) => new Request(url))),
      delete: (asked) => Promise.resolve(kept.delete(nameOf(asked))),
    };
  };
  return {
    open: (name) => {
      const cache = caches.get(name) ?? makeCache();
      caches.set(name, cache);
      return Promise.resolve(cache);
    },
    keys: () => Promise.resolve([...caches.keys()]),
    delete: (name) => Promise.resolve(caches.delete(name)),
  };
}
