import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { useModal } from "../hooks/useModal";
import { VersionList } from "./VersionList";

/** The versions over the photo, where there is no room beside it. */
export function VersionsSheet() {
  const { modal, setModal } = useModal();
  return (
    <BottomSheet
      isOpen={modal === "versions"}
      label="Versions"
      onOpenChange={(isOpen) => setModal(isOpen ? "versions" : undefined)}
    >
      <div className="p-4">
        <VersionList />
      </div>
    </BottomSheet>
  );
}
