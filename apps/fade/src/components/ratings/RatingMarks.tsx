import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { Ban, Flag, Star } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { ratingAtom } from "../../lib/ratings/ratings-atoms";

/** On a small photo, its stars and whether it was picked or rejected. */
export function RatingMarks({
  fileItem,
  id,
}: {
  fileItem: FileItem;
  /** What the photo is described by, for who can't see the marks. */
  id: string;
}) {
  const t = useWords();
  const { stars, flag } = useAtomValue(ratingAtom(fileItem.key));
  const Icon = flag === "picked" ? Flag : Ban;
  return (
    <span id={id} className="pointer-events-none text-white">
      {flag === "rejected" && (
        <span aria-hidden className="absolute inset-0 bg-black/60" />
      )}
      {flag !== "unmarked" && (
        <span className="absolute top-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60">
          <Icon aria-hidden className="h-3 w-3" />
          <span className="sr-only">{t(`filter.${flag}`)}</span>
        </span>
      )}
      {stars > 0 && (
        <span className="absolute right-1 bottom-1 flex h-5 items-center gap-0.5 rounded-full bg-black/60 px-1.5 text-xs">
          <span aria-hidden>{stars}</span>
          <Star aria-hidden className="h-3 w-3 fill-current" />
          <span className="sr-only">{t("rating.stars", { count: stars })}</span>
        </span>
      )}
    </span>
  );
}
