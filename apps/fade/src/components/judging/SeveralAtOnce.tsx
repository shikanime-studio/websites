import type { FileItem } from "../../lib/photos/fs";
import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { useElementSize } from "@shikanime-studio/design";
import { Ban } from "lucide-react";
import { useRef, useState } from "react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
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
  const toggle = (key: string) => {
    const next = new Set(dropped);
    if (!next.delete(key)) next.add(key);
    setDropped(next);
  };
  const kept = front.length - dropped.size;
  return (
    <div data-judging="together" className="flex min-h-0 flex-1 flex-col">
      <Tiles files={front} dropped={dropped} onToggle={toggle} />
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

/** The photos in as many columns as show them largest. */
function Tiles({
  files,
  dropped,
  onToggle,
}: {
  files: readonly FileItem[];
  dropped: ReadonlySet<string>;
  onToggle: (key: string) => void;
}) {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  const columns = columnsFor(files.length, useElementSize(ref));
  const { wasDragged, handlers } = useCloseDrag();
  return (
    <div
      ref={ref}
      className="grid min-h-0 flex-1 auto-rows-fr gap-0.5"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {files.map((file) => (
        <button
          key={file.key}
          type="button"
          aria-label={t("judge.drop", { name: file.name })}
          aria-pressed={dropped.has(file.key)}
          className="focus-visible:outline-accent-bg hover:bg-muted relative min-h-0 min-w-0 touch-none border-0 bg-transparent p-1 focus-visible:outline-2"
          {...handlers}
          onClick={() => {
            if (!wasDragged()) onToggle(file.key);
          }}
        >
          <Tile file={file} isDropped={dropped.has(file.key)} />
        </button>
      ))}
    </div>
  );
}

function Tile({ file, isDropped }: { file: FileItem; isDropped: boolean }) {
  return (
    <>
      <span className={`block h-full w-full ${isDropped ? "opacity-25" : ""}`}>
        <LargePhoto fileItem={file} />
      </span>
      {isDropped && (
        <Ban aria-hidden className="absolute inset-0 m-auto h-10 w-10" />
      )}
    </>
  );
}
