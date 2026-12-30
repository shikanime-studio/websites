import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { useWords } from "../i18n/messages";

/** Names who made a card, or says in the reader's words why there is no one. */
export function useArtistName() {
  const t = useWords();
  return ({ name, nameless }: Card["artist"]): string =>
    nameless ? t(`artist.${nameless}`) : name;
}
