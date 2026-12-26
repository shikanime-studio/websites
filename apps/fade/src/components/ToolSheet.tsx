import type { Tool } from "../lib/tool-atoms";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { AloneContext } from "../lib/alone-context";
import { toolAtom } from "../lib/tool-atoms";
import { CopySection } from "./CopySection";
import { CropSection } from "./CropSection";
import { DriveSection } from "./DriveSection";
import { HistorySection } from "./HistorySection";
import { ModuleTabs } from "./ModuleSections";
import { OverlaysSection } from "./OverlaysSection";
import { PresetsSection } from "./PresetsSection";
import { RetouchSection } from "./RetouchSection";
import { CameraSection, GeneralSection, GroupedFilesSection } from "./Sidebar";

/** The tool in hand on a phone, between the photo and the tabs. */
export function ToolSheet() {
  const tool = useAtomValue(toolAtom);
  if (!tool) return null;

  return (
    <section
      key={tool}
      aria-label={tool}
      className="bg-surface border-border animate-sheet-in max-h-[40dvh] shrink-0 overflow-y-auto overscroll-contain border-t p-4"
    >
      <Suspense
        fallback={
          <div className="flex justify-center py-6">
            <Spinner size="md" shade="subtle" />
          </div>
        }
      >
        <AloneContext value={tool !== "More"}>
          <ToolControls tool={tool} />
        </AloneContext>
      </Suspense>
    </section>
  );
}

function ToolControls({ tool }: { tool: Tool }) {
  const { selectedFile } = useGallery();
  switch (tool) {
    case "Adjust":
      return <ModuleTabs />;
    case "Crop":
      return <CropSection />;
    case "Heal":
      return <RetouchSection />;
    case "Overlays":
      return <OverlaysSection />;
    case "Presets":
      return <PresetsSection />;
    case "More":
      return (
        selectedFile && (
          <>
            <DriveSection />
            <HistorySection />
            <CopySection />
            <GeneralSection fileItem={selectedFile} />
            <CameraSection fileItem={selectedFile} />
            <GroupedFilesSection fileItem={selectedFile} />
          </>
        )
      );
  }
}
