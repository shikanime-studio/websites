import type { Shortfall } from "@shikanime-studio/images";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useWords } from "../../i18n/messages";

interface LesserPhotoProps {
  name: string;
  shortfall: Shortfall;
}

/** Tells that a RAW photo is shown with less than its file holds. */
export function LesserPhoto({ name, shortfall }: LesserPhotoProps) {
  const t = useWords();
  useAttention({
    id: "lesser-photo",
    what: t(`raw.${shortfall}`, { name }),
    help: t(shortfall === "lens" ? "raw.lens.help" : "raw.help"),
  });
  return null;
}
