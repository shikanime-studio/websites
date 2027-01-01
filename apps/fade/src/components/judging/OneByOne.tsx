import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { rateOneAtom, unmarkOneAtom } from "../../lib/judging/mark-atoms";
import { shownRatingAtom } from "../../lib/ratings/rate-atoms";
import { Filmstrip } from "../photos/Filmstrip";
import { RateButtons } from "../ratings/RateButtons";
import { JudgingBar } from "./JudgingBar";
import { Ahead, LargePhoto } from "./LargePhoto";

/** One large photo over the strip. A mark goes on to the next. */
export function OneByOne() {
  const t = useWords();
  const { files, selectedFile, selectedIndex, navigateNext, navigatePrevious } =
    useGallery();
  const rating = useAtomValue(shownRatingAtom);
  const rate = useAtomSet(rateOneAtom);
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
        <RateButtons
          rating={rating}
          onStars={(stars) => rate({ stars })}
          onFlag={(flag) => rate({ flag })}
        />
      </JudgingBar>
    </div>
  );
}
