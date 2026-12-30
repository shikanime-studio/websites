import type { FileItem } from "../../lib/photos/fs";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useState } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { PresetBrowser } from "./PresetBrowser";
import { PresetStrength } from "./PresetStrength";
import { PresetStrip } from "./PresetStrip";
import { SavePreset } from "./SavePreset";

type Opened = "all" | "save" | null;

/** The presets in a window with panels: a row where it is wide, or all. */
export function PresetsPanel({ isWide }: { isWide: boolean }) {
  const { selectedFile } = useGallery();
  const [opened, setOpened] = useState<Opened>(null);
  if (!selectedFile) return null;
  const save = () => setOpened("save");
  return (
    <>
      {isWide ? (
        <div className="flex h-full min-w-0 items-stretch">
          <PresetStrip
            fileItem={selectedFile}
            onAll={() => setOpened("all")}
            onSave={save}
          />
          <div className="border-border flex w-48 shrink-0 items-center border-l px-3 empty:hidden">
            <PresetStrength />
          </div>
        </div>
      ) : (
        <div className="p-3">
          <PresetBrowser fileItem={selectedFile} onSave={save} />
        </div>
      )}
      <AllPresets
        fileItem={selectedFile}
        isOpen={opened === "all"}
        onClose={() => setOpened(null)}
        onSave={save}
      />
      <SavePreset isOpen={opened === "save"} onClose={() => setOpened(null)} />
    </>
  );
}

function AllPresets({
  fileItem,
  isOpen,
  onClose,
  onSave,
}: {
  fileItem: FileItem;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useWords();
  const close = (isOpen: boolean) => (isOpen ? null : onClose());
  return (
    <Dialog
      aria-label={t("presets")}
      isOpen={isOpen}
      width={720}
      onOpenChange={close}
    >
      {isOpen && (
        <Layout
          header={<DialogHeader title={t("presets")} onOpenChange={close} />}
          content={
            <LayoutContent>
              <PresetBrowser fileItem={fileItem} onSave={onSave} />
            </LayoutContent>
          }
        />
      )}
    </Dialog>
  );
}
