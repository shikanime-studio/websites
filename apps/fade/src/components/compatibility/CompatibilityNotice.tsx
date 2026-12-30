import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioUnsupportedNotice } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import {
  warningsAtom,
  warningWordsAtom,
} from "../../lib/compatibility/compatibility-atoms";

/** Says at the start what won't work here, until the user waves it away. */
export function CompatibilityNotice() {
  const t = useWords();
  const words = useAtomValue(warningWordsAtom);
  const dismiss = useAtomSet(warningsAtom);
  if (words.length === 0) return null;
  return (
    <div className="mb-8">
      <StudioUnsupportedNotice
        help={words.map((word) => t(word)).join(" ")}
        onDismiss={() => dismiss()}
        what={t("compat.notice")}
      />
    </div>
  );
}
