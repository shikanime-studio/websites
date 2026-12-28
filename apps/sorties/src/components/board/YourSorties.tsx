import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { isFailure } from "effect/reactivity/AsyncResult";
import { sortiesAtom } from "../../lib/atoms";
import { newSorties, sortiesWith } from "../../lib/changes";
import { useChanges } from "../../lib/outbox";
import { BoardFailed } from "./BoardFailed";
import { SortieBoard } from "./SortieBoard";
import { WaitingSorties } from "./WaitingSorties";

/** The sorties someone is in, with those that are not sent yet on top. */
export function YourSorties() {
  const result = useAtomSuspense(sortiesAtom, { includeFailure: true });
  const retry = useAtomRefresh(sortiesAtom);
  const changes = useChanges();
  const waiting = newSorties(changes);
  if (isFailure(result)) {
    return (
      <>
        <ul>
          <WaitingSorties sorties={waiting} />
        </ul>
        <BoardFailed onRetry={retry} />
      </>
    );
  }
  const sorties = sortiesWith(result.value, changes);
  if (sorties.length === 0 && waiting.length === 0) return null;
  return <SortieBoard sorties={sorties} waiting={waiting} />;
}
