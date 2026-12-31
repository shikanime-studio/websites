import type { Flag } from "../../lib/ratings/ratings";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Ban, Flag as FlagIcon } from "lucide-react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { markOneAtom, unmarkOneAtom } from "../../lib/judging/mark-atoms";
import { shownRatingAtom } from "../../lib/ratings/rate-atoms";
import { Filmstrip } from "../photos/Filmstrip";
import { JudgingBar } from "./JudgingBar";
import { Ahead, LargePhoto } from "./LargePhoto";

/** One large photo over the strip. A mark goes on to the next. */
export function OneByOne() {
  const t = useWords();
  const { files, selectedFile, selectedIndex, navigateNext, navigatePrevious } =
    useGallery();
  const { flag } = useAtomValue(shownRatingAtom);
  const mark = useAtomSet(markOneAtom);
  const past = useAtomValue(unmarkOneAtom);
  const undo = useAtomSet(unmarkOneAtom);
  const { handlers } = useCloseDrag((to) =>
    to === "next" ? navigateNext() : navigatePrevious(),
  );
  if (!selectedFile) return null;
  return (
    <div data-judging="one" className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 touch-none p-1" {...handlers}>
        <LargePhoto key={selectedFile.key} fileItem={selectedFile} />
      </div>
      <Ahead files={files.slice(selectedIndex + 1, selectedIndex + 3)} />
      <div className="h-16 shrink-0">
        <Filmstrip />
      </div>
      <JudgingBar
        says={t("judge.at", { at: selectedIndex + 1, count: files.length })}
        onUndo={past > 0 ? () => undo() : undefined}
      >
        {(["rejected", "picked"] as const).map((one: Flag) => (
          <Button
            key={one}
            aria-pressed={flag === one}
            icon={
              one === "picked" ? (
                <FlagIcon
                  aria-hidden
                  className={`h-4 w-4 ${flag === one ? "fill-current" : ""}`}
                />
              ) : (
                <Ban aria-hidden className="h-4 w-4" />
              )
            }
            label={t(one === "picked" ? "rating.pick" : "rating.reject")}
            onClick={() => mark(one)}
            variant={one === "picked" ? "primary" : "secondary"}
          />
        ))}
      </JudgingBar>
    </div>
  );
}
