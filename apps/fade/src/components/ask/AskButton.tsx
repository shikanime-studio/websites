import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { assistantStateAtom } from "@shikanime-studio/foundation/assistant";
import { WandSparkles } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { KeyAttribute } from "../../lib/pointing/whereabouts";

/**
 * Opens the field to ask for an edit in, and closes it again. A phone has no
 * room for it beside the sign of a connected assistant, which can edit as well.
 */
export function AskButton() {
  const t = useWords();
  const [isOpen, setIsOpen] = useAtom(isAskOpenAtom);
  const hasEdits = !useAtomValue(isLoadingEditsAtom);
  const isPhone = useIsPhone();
  const { connected } = useAtomValue(assistantStateAtom);
  if (isPhone && connected.size > 0) return null;
  return (
    <StudioIconButton
      {...{ [KeyAttribute]: "ask" }}
      aria-expanded={isOpen}
      icon={<WandSparkles />}
      isDisabled={!hasEdits}
      label={t("ask")}
      onClick={() => setIsOpen(!isOpen)}
      size="sm"
      variant="ghost"
    />
  );
}
