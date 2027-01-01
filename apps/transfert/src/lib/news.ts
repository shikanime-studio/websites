import { newsWords } from "@shikanime-studio/accounts-sdk/newsroom";
import { filledIn, wordIn } from "../i18n/messages";

/** Tells who asked for files that some are there. */
export const receivedNews = (
  transfer: string,
  from: string,
  title: string,
) => ({
  words: newsWords((language) => ({
    title: filledIn(language, "news.received", { name: from }),
    body: title,
  })),
  path: `/t/${transfer}`,
  key: `received/${transfer}`,
  replaces: false,
});

/** Tells someone of a link that another person sent them. */
export const sentNews = (
  transfer: string,
  from: string,
  { about, isLocked }: { about: string; isLocked: boolean },
) => ({
  words: newsWords((language) => ({
    title: filledIn(language, "email.title", { name: from }),
    body: isLocked
      ? `${about} · ${filledIn(language, "email.password", { name: from })}`
      : about,
  })),
  path: `/t/${transfer}`,
  key: `sent/${transfer}`,
  replaces: false,
});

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
