import { useLocale } from "@astryxdesign/core/i18n";
import { defaultLanguage, languageOf } from "./languages";

const en = {
  signIn: "Sign in",
  signOut: "Sign out",
  account: "Your account",
  language: "Language",
  footer: "Footer",
  apps: "Apps",
  studioApps: "Studio apps",
  "purpose.Shikanime Studio": "The studio",
  "purpose.Fade": "Photo editing",
  "purpose.Hikari": "Photoshoots",
  "purpose.Reiya": "Merch and artists",
  "purpose.Transfert": "Sending files",
  "purpose.Accounts": "Your account",
  "purpose.Docs": "How it works",
};

export type StudioWord = keyof typeof en;

/** The words of the parts that every app shares: the header and the footer. */
export const studioWords = {
  en,
  fr: {
    signIn: "Se connecter",
    signOut: "Se déconnecter",
    account: "Votre compte",
    language: "Langue",
    footer: "Pied de page",
    apps: "Apps",
    studioApps: "Les apps du studio",
    "purpose.Shikanime Studio": "Le studio",
    "purpose.Fade": "Retouche photo",
    "purpose.Hikari": "Séances photo",
    "purpose.Reiya": "Goodies et artistes",
    "purpose.Transfert": "Envoi de fichiers",
    "purpose.Accounts": "Votre compte",
    "purpose.Docs": "Comment ça marche",
  },
  ja: {
    signIn: "ログイン",
    signOut: "ログアウト",
    account: "アカウント",
    language: "言語",
    footer: "フッター",
    apps: "アプリ",
    studioApps: "スタジオのアプリ",
    "purpose.Shikanime Studio": "スタジオ",
    "purpose.Fade": "写真編集",
    "purpose.Hikari": "撮影",
    "purpose.Reiya": "グッズとアーティスト",
    "purpose.Transfert": "ファイル送信",
    "purpose.Accounts": "アカウント",
    "purpose.Docs": "使い方と仕組み",
  },
} as const satisfies Record<string, Record<StudioWord, string>>;

/** The shared words, in English for a site that has no `StudioI18n`. */
export function useStudioWords(): Readonly<Record<StudioWord, string>> {
  return studioWords[languageOf(useLocale()) ?? defaultLanguage];
}
