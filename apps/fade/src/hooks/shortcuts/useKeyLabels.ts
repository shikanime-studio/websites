import { detectPlatform } from "@tanstack/react-hotkeys";
import { useWords } from "../../i18n/messages";

/** What is printed on the keys, in the language of the page. */
export function useKeyLabels() {
  const t = useWords();
  return {
    Home: t("key.home"),
    End: t("key.end"),
    Space: t("key.space"),
    PageUp: t("key.pageUp"),
    PageDown: t("key.pageDown"),
    Insert: t("key.insert"),
    // A Mac has a sign for it, the same in all languages.
    ...(detectPlatform() !== "mac" && { Shift: t("key.shift") }),
  };
}
