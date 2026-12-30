import { newsWords } from "@shikanime-studio/foundation/news/sender";
import { wordIn } from "../i18n/messages";

/** Tells who sent a link that someone has downloaded from it, the first time. */
export const downloadedNews = (transfer: string, name: string) => ({
  words: newsWords((language) => ({
    title: wordIn(language, "news.downloaded"),
    body: name,
  })),
  path: "/",
  key: `downloaded/${transfer}`,
  // Once is enough: the start page counts the others.
  replaces: false,
});
