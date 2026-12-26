import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioLanguageMenu } from "@shikanime-studio/design";
import { useSyncExternalStore } from "react";
import { LANGUAGES } from "../i18n/messages";
import { currentLocale } from "../lib/preferences";

export function LanguagePicker() {
  const t = useTranslator();
  const lang = useSyncExternalStore(
    currentLocale.subscribe,
    currentLocale.get,
    () => "en" as const,
  );

  return (
    <StudioLanguageMenu
      label={t("nav.selectLanguage")}
      languages={LANGUAGES}
      onChange={currentLocale.set}
      value={lang}
    />
  );
}
