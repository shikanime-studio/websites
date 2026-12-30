import type { PageText } from "./page-text";

const texts = {
  ...import.meta.glob<PageText>("../../../docs/**/*.md", {
    import: "default",
  }),
  ...import.meta.glob<PageText>("../../../../../packages/*/README.md", {
    import: "default",
  }),
};

const start = "../../../../../";
const own = "apps/docs/";

/** A file as it is named from here. */
const nameOf = (file: string) =>
  file.startsWith(own)
    ? `../../../${file.slice(own.length)}`
    : `${start}${file}`;

const loads = new Map<string, Promise<PageText>>();
const loaded = new Map<string, PageText>();

/** Loads the text of a file of the repository, once. */
export function loadPageText(file: string): Promise<PageText> {
  const before = loads.get(file);
  if (before) return before;
  const load = texts[nameOf(file)];
  if (!load) return Promise.reject(new Error(`There is no page in ${file}`));
  const loading = load().then((text) => {
    loaded.set(file, text);
    return text;
  });
  // Without a connection it may fail, and then it is asked for again.
  loading.catch(() => loads.delete(file));
  loads.set(file, loading);
  return loading;
}

/** The text of a file, if it is there already. */
export const pageTextNow = (file: string): PageText | undefined =>
  loaded.get(file);
