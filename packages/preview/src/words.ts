import { useLocale } from "@astryxdesign/core/i18n";

interface PreviewWords {
  files: string;
  preview: string;
  previewOf: (name: string) => string;
  loading: (name: string) => string;
  close: string;
  previous: string;
  next: string;
  download: string;
  downloadOf: (name: string) => string;
  remove: string;
  removeOf: (name: string) => string;
  none: string;
}

const en: PreviewWords = {
  files: "Files",
  preview: "Preview",
  previewOf: (name) => `Preview ${name}`,
  loading: (name) => `Loading ${name}`,
  close: "Close preview",
  previous: "Previous file",
  next: "Next file",
  download: "Download",
  downloadOf: (name) => `Download ${name}`,
  remove: "Leave out",
  removeOf: (name) => `Leave out ${name}`,
  none: "Preview not available for this file type",
};

export const previewWords = {
  en,
  fr: {
    files: "Fichiers",
    preview: "Aperçu",
    previewOf: (name) => `Aperçu de ${name}`,
    loading: (name) => `Chargement de ${name}`,
    close: "Fermer l'aperçu",
    previous: "Fichier précédent",
    next: "Fichier suivant",
    download: "Télécharger",
    downloadOf: (name) => `Télécharger ${name}`,
    remove: "Retirer",
    removeOf: (name) => `Retirer ${name}`,
    none: "Pas d'aperçu pour ce type de fichier",
  },
  ja: {
    files: "ファイル",
    preview: "プレビュー",
    previewOf: (name) => `${name} をプレビュー`,
    loading: (name) => `${name} を読み込み中`,
    close: "プレビューを閉じる",
    previous: "前のファイル",
    next: "次のファイル",
    download: "ダウンロード",
    downloadOf: (name) => `${name} をダウンロード`,
    remove: "外す",
    removeOf: (name) => `${name} を外す`,
    none: "この種類のファイルはプレビューできません",
  },
} satisfies Record<string, PreviewWords>;

const isTranslated = (locale: string): locale is keyof typeof previewWords =>
  Object.hasOwn(previewWords, locale);

/** The words around a preview, in the language of the app that shows it. */
export function usePreviewWords(): PreviewWords {
  const locale = useLocale();
  return isTranslated(locale) ? previewWords[locale] : en;
}
