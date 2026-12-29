import type { ComponentProps } from "react";
import type { showcasesAtom } from "../../rpc/client";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useCardResult } from "../../hooks/useCardResult";
import { useWords } from "../../i18n/messages";
import { GalleryLoading } from "../cards/CardsLoading";
import { OpenableCards } from "./OpenableCards";

interface GalleryProps extends Omit<
  ComponentProps<typeof OpenableCards>,
  "cards"
> {
  atom: typeof showcasesAtom;
}

/** Every card of one kind, and their outline until they are here. */
export function Gallery({ atom, ...shown }: GalleryProps) {
  const t = useWords();
  const result = useCardResult(atom, t("gallery.failed"));

  return isInitial(result) ? (
    <GalleryLoading />
  ) : (
    <OpenableCards cards={getOrElse(result, () => [])} {...shown} />
  );
}
