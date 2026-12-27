import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { useModal } from "../../hooks/useModal";
import { useWords } from "../../i18n/messages";
import { VersionList } from "./VersionList";

/** The versions over the photo, where there is no room beside it. */
export function VersionsSheet() {
  const t = useWords();
  const { modal, setModal } = useModal();
  return (
    <BottomSheet
      isOpen={modal === "versions"}
      label={t("panel.versions")}
      onOpenChange={(isOpen) => setModal(isOpen ? "versions" : undefined)}
    >
      <div className="p-4">
        <VersionList />
      </div>
    </BottomSheet>
  );
}
