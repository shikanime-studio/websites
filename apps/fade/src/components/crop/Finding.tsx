import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Interrupt } from "effect/reactivity/Atom";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  autocropAtom,
  autocropProgressAtom,
  lastFindingAtom,
} from "../../lib/crop/autocrop-atoms";

/**
 * What came of looking for a crop, or for walls in the section that has those.
 * What only takes a moment says nothing: the photo shows it. Many photos take
 * longer, so those are counted and can be stopped.
 */
export function Finding({ isOfWalls = false }: { isOfWalls?: boolean }) {
  const t = useWords();
  const stop = useAtomSet(autocropAtom);
  const progress = useAtomValue(autocropProgressAtom);
  const last = useAtomValue(lastFindingAtom);
  if ((last?._tag === "Walls") !== isOfWalls) return null;
  const isLong = progress !== null && progress.of > 1;
  return (
    <div className="flex items-center justify-between gap-2 empty:hidden">
      <div role="status" aria-label={t("autocrop.result")}>
        {progress ? (
          <Text type="supporting">
            {t("autocrop.cropping", { ...progress })}
          </Text>
        ) : (
          <Result isOfWalls={isOfWalls} />
        )}
      </div>
      {isLong && (
        <Button
          label={t("autocrop.stop")}
          size="sm"
          variant="secondary"
          onClick={() => stop(Interrupt)}
        />
      )}
    </div>
  );
}

/** What could not be done, or how many photos changed out of sight. */
function Result({ isOfWalls }: { isOfWalls: boolean }) {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(autocropAtom);
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    // Who stopped it knows.
    onFailure: ({ cause }) =>
      Cause.hasInterruptsOnly(cause) ? null : (
        <Text type="supporting">{why(cause, t("autocrop.failed"))}</Text>
      ),
    onSuccess: ({ value: { cropped, failed, unclear } }) => {
      if (failed > 0)
        return (
          <Text type="supporting">
            {t("autocrop.doneSome", { count: cropped, failed })}
          </Text>
        );
      if (unclear > 0)
        return (
          <Text type="supporting">
            {t("autocrop.unclear", { count: unclear })}
          </Text>
        );
      return cropped > 1 ? (
        <Text type="supporting">
          {t(isOfWalls ? "lens.walls.done" : "autocrop.done", {
            count: cropped,
          })}
        </Text>
      ) : null;
    },
  });
}
