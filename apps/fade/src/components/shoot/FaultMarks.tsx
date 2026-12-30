import type { FileItem } from "../../lib/photos/fs";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { faultsOf } from "../../lib/shoot/faults";
import { findingsAtom } from "../../lib/shoot/findings-atoms";

/** On a small photo, that it may be blurry or that eyes may be closed. */
export function FaultMarks({
  fileItem,
  id,
}: {
  fileItem: FileItem;
  /** What the photo is described by, for who can't see the marks. */
  id: string;
}) {
  const t = useWords();
  const findings = useAtomValue(findingsAtom(fileItem.key));
  if (!findings) return null;
  return (
    <span
      id={id}
      className="pointer-events-none absolute bottom-1 left-1 flex gap-1"
    >
      {faultsOf(findings).map(({ words, Icon }) => (
        <Tooltip key={words} content={t(words)}>
          <span className="pointer-events-auto flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white">
            <Icon aria-hidden className="h-3 w-3" />
            <span className="sr-only">{t(words)}</span>
          </span>
        </Tooltip>
      ))}
    </span>
  );
}
