import { useWords } from "../i18n/messages";

/** The categories that every language has a word for, by their own name. */
const KNOWN = {
  Apparel: "category.apparel",
  Doujinshi: "category.doujinshi",
  Keychains: "category.keychains",
  Mugs: "category.mugs",
  Pins: "category.pins",
  Plushies: "category.plushies",
  Prints: "category.prints",
  Stickers: "category.stickers",
} as const;

const isKnown = (name: string): name is keyof typeof KNOWN =>
  Object.hasOwn(KNOWN, name);

/** Names a category. One that was added since keeps the name it was given. */
export function useCategoryName() {
  const t = useWords();
  return (name: string): string => (isKnown(name) ? t(KNOWN[name]) : name);
}
