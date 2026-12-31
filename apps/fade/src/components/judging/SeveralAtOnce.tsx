import type { FileItem } from "../../lib/photos/fs";
import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { Ban } from "lucide-react";
import { useRef, useState } from "react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import { useElementSize } from "../../hooks/useElementSize";
import { useWords } from "../../i18n/messages";
import { roundAtom } from "../../lib/judging/round-atoms";
import { columnsFor } from "../../lib/judging/tiles";
import { JudgingBar } from "./JudgingBar";
import { Ahead, LargePhoto } from "./LargePhoto";
import { NoneLeft } from "./NoneLeft";

/** Photos that are alike, or that come next: the weak ones are dropped. */
export function SeveralAtOnce() {
  const [{ front, waiting, past }, act] = useAtom(roundAtom("several"));
  const undo = past.length > 0 ? () => act({ _tag: "undo" }) : undefined;
  const [first] = front;
  if (!first) return <NoneLeft onUndo={undo} />;
  return (
    <>
      <Group
        // What was dropped is only of these.
        key={front.map(({ key }) => key).join("\n")}
        front={front}
        left={waiting.length}
        onUndo={undo}
        onDone={(dropped) => act({ _tag: "sift", dropped })}
      />
      <Ahead files={waiting.slice(0, 4)} />
    </>
  );
}

function Group({
  front,
  left,
  onUndo,
  onDone,
}: {
  front: readonly FileItem[];
  left: number;
  onUndo: (() => void) | undefined;
  onDone: (dropped: ReadonlySet<string>) => void;
}) {
  const t = useWords();
  const [dropped, setDropped] = useState<ReadonlySet<string>>(() => new Set());
  const ref = useRef<HTMLDivElement>(null);
  const columns = columnsFor(front.length, useElementSize(ref));
  const { wasDragged, handlers } = useCloseDrag();
  const toggle = (key: string) => {
    const next = new Set(dropped);
    if (!next.delete(key)) next.add(key);
    setDropped(next);
  };
  const kept = front.length - dropped.size;
  return (
    <div data-judging="together" className="flex min-h-0 flex-1 flex-col">
      <div
        ref={ref}
        className="grid min-h-0 flex-1 auto-rows-fr gap-0.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {front.map((file) => (
          <button
            key={file.key}
            type="button"
            aria-label={t("judge.drop", { name: file.name })}
            aria-pressed={dropped.has(file.key)}
            className="focus-visible:outline-accent-bg hover:bg-muted relative min-h-0 min-w-0 touch-none border-0 bg-transparent p-1 focus-visible:outline-2"
            {...handlers}
            onClick={() => {
              if (!wasDragged()) toggle(file.key);
            }}
          >
            <span
              className={`block h-full w-full ${dropped.has(file.key) ? "opacity-25" : ""}`}
            >
              <LargePhoto fileItem={file} />
            </span>
            {dropped.has(file.key) && (
              <Ban aria-hidden className="absolute inset-0 m-auto h-10 w-10" />
            )}
          </button>
        ))}
      </div>
      <JudgingBar says={t("judge.weak", { count: left })} onUndo={onUndo}>
        <Button
          label={t("judge.keep", { count: kept })}
          onClick={() => onDone(dropped)}
          variant="primary"
        />
      </JudgingBar>
    </div>
  );
}
