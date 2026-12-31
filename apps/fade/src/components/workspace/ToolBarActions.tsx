import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { History } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useModal } from "../../hooks/useModal";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { KeyAttribute } from "../../lib/pointing/marks";
import { AskButton } from "../ask/AskButton";
import { LayoutsButton } from "../layouts/LayoutsButton";

/** The keys of the editor, as far as the window has room for them. */
export function ToolBarActions() {
  const t = useWords();
  const hasEdits = !useAtomValue(isLoadingEditsAtom);
  const isPhone = useIsPhone();
  const { setModal } = useModal();

  return (
    <div className="studio-header__group">
      {!isPhone && <LayoutsButton />}
      {/* Elsewhere these are panels. */}
      {isPhone && <AskButton />}
      {isPhone && (
        <StudioIconButton
          {...{ [KeyAttribute]: "versions" }}
          icon={<History />}
          label={t("panel.versions")}
          isDisabled={!hasEdits}
          onClick={() => setModal("versions")}
          size="sm"
          variant="ghost"
        />
      )}
    </div>
  );
}
