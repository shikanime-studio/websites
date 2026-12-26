import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { useModal } from "../hooks/useModal";
import { VersionList } from "./VersionList";

/** Beside the photo: every version of its edits. */
export function VersionsPanel() {
  return (
    <aside
      aria-label="Versions"
      className="bg-surface border-border flex w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4"
    >
      <h2 className="studio-label m-0">Versions</h2>
      <VersionList />
    </aside>
  );
}

/** The same over the photo, where there is no room beside it. */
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
