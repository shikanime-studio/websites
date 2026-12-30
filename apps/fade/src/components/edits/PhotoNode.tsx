import { useAtomSet } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { shownUpToAtom } from "../../lib/edits/edits-atoms";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { StepPreview } from "./StepPreview";

/** Shows the photo without its edits, and with them again. */
export function PhotoNode({
  id,
  isSelected,
}: {
  id: string;
  isSelected: boolean;
}) {
  const t = useWords();
  const show = useAtomSet(shownUpToAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  return (
    <button
      type="button"
      aria-label={t("step.raw")}
      aria-pressed={isSelected}
      className={`bg-card studio-label flex h-full w-full cursor-pointer items-center gap-2 border ${
        isSelected ? "border-accent-bg" : "border-border"
      }`}
      title={t("step.raw")}
      onClick={() => {
        // A tool in hand works on the photo with its edits.
        holdFrameTool(null);
        show(isSelected ? null : id);
      }}
    >
      <StepPreview id={id} />
      {t("photos.view")}
    </button>
  );
}
