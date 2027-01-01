import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { useElementSize } from "@shikanime-studio/design";
import { useRef } from "react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import { useRound } from "../../hooks/judging/useRound";
import { useWords } from "../../i18n/messages";
import { columnsFor } from "../../lib/judging/tiles";
import { ratingsAtom } from "../../lib/ratings/ratings-atoms";
import { JudgedPhoto } from "./JudgedPhoto";
import { JudgingBar } from "./JudgingBar";
import { Ahead } from "./LargePhoto";
import { NoneLeft } from "./NoneLeft";

/** Photos that are alike, or that come next, until each has its mark. */
export function SeveralAtOnce() {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const drag = useCloseDrag();
  const ratings = useAtomValue(ratingsAtom);
  const { front, waiting, undo, keep, photoAt } = useRound("several");
  if (front.length === 0) return <NoneLeft onUndo={undo} />;
  const kept = front.filter(
    ({ key }) => ratings.get(key)?.flag !== "rejected",
  ).length;
  const columns = columnsFor(front.length, size);
  return (
    <div data-judging="together" className="flex min-h-0 flex-1 flex-col">
      <div
        ref={ref}
        className="grid min-h-0 flex-1 auto-rows-fr gap-0.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {front.map((file, at) => (
          <JudgedPhoto key={file.key} {...photoAt(file, at)} drag={drag} />
        ))}
      </div>
      <Ahead files={waiting.slice(0, 4)} />
      <JudgingBar
        says={t("judge.left", { count: waiting.length })}
        onUndo={undo}
      >
        <Button
          label={t("judge.keep", { count: kept })}
          onClick={keep}
          variant="primary"
        />
      </JudgingBar>
    </div>
  );
}
