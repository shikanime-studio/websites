import type { Common } from "@shikanime-studio/foundation/failure";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import type { ReactNode } from "react";
import { useAtomRefresh } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { Option } from "effect";
import { isFailure, value } from "effect/reactivity/AsyncResult";
import { useCardResult } from "../../hooks/useCardResult";

/** The cards of an atom: their outline first, then them, or why there are none. */
export function CardsOf<A>({
  atom,
  children,
  loading,
}: {
  atom: Atom<AsyncResult<readonly A[], Common>>;
  children: (cards: readonly A[]) => ReactNode;
  loading: ReactNode;
}) {
  const result = useCardResult(atom);
  const again = useAtomRefresh(atom);
  const cards = Option.getOrNull(value(result));
  if (cards !== null) return children(cards);
  return isFailure(result) ? (
    <NotLoaded
      again={again}
      cause={result.cause}
      isTrying={result.waiting}
      own={nothingOwn}
    />
  ) : (
    loading
  );
}
