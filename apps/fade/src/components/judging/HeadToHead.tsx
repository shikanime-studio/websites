import { useElementSize } from "@shikanime-studio/design";
import { useRef } from "react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import { useRound } from "../../hooks/judging/useRound";
import { useWords } from "../../i18n/messages";
import { JudgedPhoto } from "./JudgedPhoto";
import { JudgingBar } from "./JudgingBar";
import { Ahead } from "./LargePhoto";
import { NoneLeft } from "./NoneLeft";

/** Two photos: one that is picked or rejected gives its place to the next. */
export function HeadToHead() {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const drag = useCloseDrag();
  const { front, waiting, undo, photoAt } = useRound("duel");
  if (front.length === 0) return <NoneLeft onUndo={undo} />;
  return (
    <div data-judging="together" className="flex min-h-0 flex-1 flex-col">
      {/* Beside or above each other, as there is more room. */}
      <div
        ref={ref}
        className={`flex min-h-0 flex-1 gap-0.5 ${width > height ? "" : "flex-col"}`}
      >
        {front.map((file, at) => (
          <JudgedPhoto key={file.key} {...photoAt(file, at)} drag={drag} />
        ))}
      </div>
      <Ahead files={waiting.slice(0, 2)} />
      <JudgingBar
        says={t("judge.left", { count: waiting.length })}
        onUndo={undo}
      />
    </div>
  );
}
