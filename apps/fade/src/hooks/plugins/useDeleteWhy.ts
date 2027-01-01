import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { placeOfModuleAtom } from "../../lib/kept/kept-atoms";

/** What deleting a module does, and that it goes from other devices as well. */
export function useDeleteWhy(key: string | undefined) {
  const t = useWords();
  const place = useAtomValue(placeOfModuleAtom(key ?? ""));
  return (why: string): string =>
    place === "synced" ? `${why} ${t("plugins.deleteEverywhere")}` : why;
}
