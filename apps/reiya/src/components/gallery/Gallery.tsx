import type { ComponentProps } from "react";
import type { merchsAtom } from "../../rpc/client";
import { GalleryLoading } from "../cards/CardsLoading";
import { CardsOf } from "../cards/CardsOf";
import { OpenableCards } from "./OpenableCards";

interface GalleryProps extends Omit<
  ComponentProps<typeof OpenableCards>,
  "cards"
> {
  atom: typeof merchsAtom;
}

/** Every card of one kind, and their outline until they are here. */
export function Gallery({ atom, ...shown }: GalleryProps) {
  return (
    <CardsOf atom={atom} loading={<GalleryLoading />}>
      {(cards) => <OpenableCards cards={cards} {...shown} />}
    </CardsOf>
  );
}
