import { useAtomValue } from "@effect/atom-react";
import { Check } from "lucide-react";
import { isChoosingAtom } from "../../lib/photos/chosen-atoms";

/** A check on a photo that is chosen, and room for one while choosing. */
export function ChosenMark({
  isSelected,
  isChosen,
}: {
  /** The photo on screen, which is always among them. */
  isSelected: boolean;
  isChosen: boolean;
}) {
  const isChoosing = useAtomValue(isChoosingAtom);
  const isMarked = isChosen || (isChoosing && isSelected);
  if (!isMarked && !isChoosing) return null;
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full border ${
        isMarked
          ? "bg-accent-bg text-on-accent border-transparent"
          : "border-white bg-black/40"
      }`}
    >
      {isMarked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
    </span>
  );
}
