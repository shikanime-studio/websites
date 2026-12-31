import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useAppHotkeys, useFormatForDisplay } from "@tanstack/react-hotkeys";
import { History, Search } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { KeyAttribute } from "../../lib/pointing/whereabouts";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";
import { AskButton } from "../ask/AskButton";
import { LayoutsButton } from "../layouts/LayoutsButton";

/** The keys of the editor, as far as the window has room for them. */
export function ToolBarActions({
  onVersionsClick,
}: {
  onVersionsClick: () => void;
}) {
  const t = useWords();
  const hasEdits = !useAtomValue(isLoadingEditsAtom);
  const isPhone = useIsPhone();
  const { panels, isShown } = usePanels();
  const hasVersions = panels.some(
    (panel) => panel.id === "versions" && isShown(panel),
  );
  const openSearch = useAtomSet(isSearchingAtom);
  const { hotkey } = useAppHotkeys().search;
  const format = useFormatForDisplay();

  return (
    <div className="studio-header__group">
      {!isPhone && (
        <StudioIconButton
          icon={<Search />}
          label={t("fade.search")}
          tooltip={
            hotkey
              ? t("fade.searchKeys", { keys: format(hotkey) })
              : t("fade.search")
          }
          onClick={() => openSearch(true)}
          size="sm"
          variant="ghost"
        />
      )}
      {!isPhone && <LayoutsButton />}
      {/* Elsewhere it is a panel. */}
      {isPhone && <AskButton />}
      {(isPhone || !hasVersions) && (
        <StudioIconButton
          {...{ [KeyAttribute]: "versions" }}
          icon={<History />}
          label={t("panel.versions")}
          isDisabled={!hasEdits}
          onClick={onVersionsClick}
          size="sm"
          variant="ghost"
        />
      )}
    </div>
  );
}
