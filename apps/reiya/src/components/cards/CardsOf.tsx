import type { Common } from "@shikanime-studio/foundation/failure";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import type { ReactNode } from "react";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioTogether } from "@shikanime-studio/design";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { Option } from "effect";
import { isFailure, isInitial, value } from "effect/reactivity/AsyncResult";
import { useCardResult } from "../../hooks/useCardResult";
import { GalleryLoading } from "./GalleryLoading";

/** The cards of an atom, all at once, or why there are none. */
export function CardsOf<A>({
  atom,
  children,
}: {
  atom: Atom<AsyncResult<readonly A[], Common>>;
  children: (cards: readonly A[]) => ReactNode;
}) {
  const result = useCardResult(atom);
  const again = useAtomRefresh(atom);
  const cards = Option.getOrNull(value(result));
  return (
    <StudioTogether isRead={!isInitial(result)} waiting={<GalleryLoading />}>
      {cards !== null
        ? children(cards)
        : isFailure(result) && (
            <NotLoaded
              again={again}
              cause={result.cause}
              isTrying={result.waiting}
              own={nothingOwn}
            />
          )}
    </StudioTogether>
  );
}
