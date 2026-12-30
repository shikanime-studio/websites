import type { PickAction } from "../../lib/photos/chosen-atoms";
import { useAtomValue } from "@effect/atom-react";
import { Check } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { howToPick, isChoosingAtom } from "../../lib/photos/chosen-atoms";

/** Chooses a photo together with others, or takes it out again. */
export function PhotoTick({
  name,
  isSelected,
  isChosen,
  isSmall = false,
  onPick,
}: {
  name: string;
  /** The photo on screen, which is always among them. */
  isSelected: boolean;
  isChosen: boolean;
  /** A small photo has no room for it, until one is ticked or pointed at. */
  isSmall?: boolean;
  onPick: (more: PickAction["more"]) => void;
}) {
  const t = useWords();
  const isChoosing = useAtomValue(isChoosingAtom);
  const isTicked = isChosen || (isChoosing && isSelected);
  const isHidden = isSmall && !isTicked && !isChoosing;
  const label = t("chosen.tick", { name });
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isTicked}
      aria-label={label}
      title={label}
      className={`absolute top-0 right-0 flex h-8 w-8 cursor-pointer touch-manipulation items-start justify-end border-0 bg-transparent p-1.5 ${
        isSmall ? "" : "pointer-coarse:h-11 pointer-coarse:w-11"
      } ${
        isHidden
          ? "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden"
          : ""
      }`}
      onClick={(event) =>
        onPick(howToPick(event).more === "all" ? "all" : "tick")
      }
    >
      <span
        aria-hidden
        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
          isTicked
            ? "bg-accent-bg text-on-accent border-transparent"
            : "border-white bg-black/40"
        }`}
      >
        {isTicked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}
