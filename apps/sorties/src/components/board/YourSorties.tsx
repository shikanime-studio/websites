import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { GuideOffer } from "@shikanime-studio/foundation/guide/offer";
import { isFailure } from "effect/reactivity/AsyncResult";
import { useOpenedAt } from "../../hooks/useMoment";
import { sortiesAtom } from "../../lib/atoms";
import { newSorties, sortiesWith } from "../../lib/changes";
import { useChanges } from "../../lib/outbox";
import { asOf } from "../../lib/sortie/moment";
import { BoardFailed } from "./BoardFailed";
import { SortieBoard } from "./SortieBoard";
import { WaitingSorties } from "./WaitingSorties";

/** The sorties someone is in, with those that are not sent yet on top. */
export function YourSorties() {
  const result = useAtomSuspense(sortiesAtom, { includeFailure: true });
  const retry = useAtomRefresh(sortiesAtom);
  const changes = useChanges();
  const waiting = newSorties(changes);
  const now = useOpenedAt();
  if (isFailure(result)) {
    return (
      <>
        <ul>
          <WaitingSorties sorties={waiting} />
        </ul>
        <BoardFailed
          cause={result.cause}
          isReading={result.waiting}
          onRetry={retry}
        />
      </>
    );
  }
  const sorties = sortiesWith(result.value, changes).map((sortie) =>
    asOf(sortie, now),
  );
  if (sorties.length === 0 && waiting.length === 0) {
    return (
      <div className="px-4 pt-4 sm:px-8">
        <GuideOffer />
      </div>
    );
  }
  return <SortieBoard sorties={sorties} waiting={waiting} />;
}
