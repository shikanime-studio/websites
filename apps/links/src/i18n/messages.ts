import type { Catalogs } from "@shikanime-studio/design/i18n/catalogs";
import { useLocale } from "@astryxdesign/core/i18n";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";

const en = {
  smile: "Smile",
  "lost.title": "404 • Wrong Portal",
  "lost.description": "Not Found",
  "lost.kicker": "Not found",
  "lost.heading": "Portal miscalibrated.",
  "lost.lead": "The void says “try again”. Pick a stable timeline below.",
  "lost.site": "Main site",
  job: "Senior Software Engineer – Data & AI",
};

export type Word = keyof typeof en;

/** The words of the site, in every language. */
export const messages: Catalogs<Word> = {
  en,
  fr: {
    smile: "Sourire",
    "lost.title": "404 • Mauvais portail",
    "lost.description": "Page introuvable",
    "lost.kicker": "Introuvable",
    "lost.heading": "Portail mal calibré.",
    "lost.lead":
      "Le vide répond « réessayez ». Choisissez une ligne temporelle stable ci-dessous.",
    "lost.site": "Site principal",
    job: "Ingénieur logiciel senior – Data & IA",
  },
  ja: {
    smile: "笑顔",
    "lost.title": "404 • ポータル違い",
    "lost.description": "ページが見つかりません",
    "lost.kicker": "見つかりません",
    // It may only break where the blank without a width is.
    "lost.heading": "ポータルの\u{200B}調整ミスです。",
    "lost.lead":
      "虚無が「やり直し」と言っています。下から安定した世界線を選んでください。",
    "lost.site": "メインサイト",
    job: "シニアソフトウェアエンジニア – データ & AI",
  },
};

/**
 * The words in the language of the page. None of them has a blank, so this does
 * without `defineCatalogs`, which brings the reader of ICU messages along.
 */
export const useWords = () =>
  messages[languageOf(useLocale()) ?? defaultLanguage];
