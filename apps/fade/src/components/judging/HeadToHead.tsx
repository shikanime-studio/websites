import type { Verdict } from "../../lib/judging/rounds";
import type { FileItem } from "../../lib/photos/fs";
import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { useElementSize } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useRef } from "react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import { useWords } from "../../i18n/messages";
import { roundAtom } from "../../lib/judging/round-atoms";
import { isOverNothing } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { JudgingBar } from "./JudgingBar";
import { Ahead, LargePhoto } from "./LargePhoto";
import { NoneLeft } from "./NoneLeft";

type Judge = (verdict: Verdict) => void;

/** Two photos: the better one stays, and meets the next. */
export function HeadToHead() {
  const t = useWords();
  const [{ front, waiting, past }, act] = useAtom(roundAtom("duel"));
  const judge = (verdict: Verdict) => act({ _tag: "judge", verdict });
  const undo = past.length > 0 ? () => act({ _tag: "undo" }) : undefined;
  useVerdictKeys(judge);
  if (front.length < 2) return <NoneLeft onUndo={undo} />;

  return (
    <div data-judging="together" className="flex min-h-0 flex-1 flex-col">
      <Pair files={front} onJudge={judge} />
      <Ahead files={waiting.slice(0, 2)} />
      <JudgingBar
        says={t("judge.which", { count: waiting.length })}
        onUndo={undo}
      >
        <Button
          label={t("judge.neither")}
          onClick={() => judge("neither")}
          variant="secondary"
        />
        <Button
          label={t("judge.both")}
          onClick={() => judge("both")}
          variant="secondary"
        />
      </JudgingBar>
    </div>
  );
}

function useVerdictKeys(judge: Judge) {
  const keys = { enabled: isOverNothing, conflictBehavior: "allow" } as const;
  useHotkey(shortcuts.navigatePrevious, () => judge("first"), keys);
  useHotkey(shortcuts.navigateNext, () => judge("second"), keys);
  useHotkey(shortcuts.pick, () => judge("both"), keys);
  useHotkey(shortcuts.reject, () => judge("neither"), keys);
}

/** Two photos beside or above each other, as there is more room. */
function Pair({
  files,
  onJudge,
}: {
  files: readonly FileItem[];
  onJudge: Judge;
}) {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const { wasDragged, handlers } = useCloseDrag();
  return (
    <div
      ref={ref}
      className={`flex min-h-0 flex-1 gap-0.5 ${width > height ? "" : "flex-col"}`}
    >
      {files.map((file, at) => (
        <button
          key={file.key}
          type="button"
          aria-label={t("judge.better", { name: file.name })}
          className="focus-visible:outline-accent-bg hover:bg-muted relative min-h-0 min-w-0 flex-1 touch-none border-0 bg-transparent p-1 focus-visible:outline-2"
          {...handlers}
          onClick={() => {
            if (!wasDragged()) onJudge(at === 0 ? "first" : "second");
          }}
        >
          <LargePhoto fileItem={file} />
        </button>
      ))}
    </div>
  );
}
