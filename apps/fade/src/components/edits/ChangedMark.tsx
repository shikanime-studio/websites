import type { RenderPlugin } from "@shikanime-studio/images";
import { useAtomValue } from "@effect/atom-react";
import { isActive } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { editedLayerAtom } from "../../lib/edits/edits-atoms";

/** Says that a tool does something to the photo now, also when it is folded. */
export function ChangedMark({ parts }: { parts: readonly RenderPlugin[] }) {
  const t = useWords();
  const layer = useAtomValue(editedLayerAtom);
  const isChanged =
    layer !== null && parts.some((part) => isActive(part, layer.modules));
  return isChanged ? (
    <span
      role="img"
      aria-label={t("tool.changed")}
      className="bg-accent-bg h-1.5 w-1.5 rounded-full"
    />
  ) : null;
}
