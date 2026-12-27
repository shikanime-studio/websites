import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomSet } from "@effect/atom-react";
import { StudioFooter } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense, useEffect } from "react";
import { DriveBrowser } from "../components/DriveBrowser";
import { ExportDialog } from "../components/ExportDialog";
import { Filmstrip } from "../components/Filmstrip";
import { MainViewer } from "../components/MainViewer";
import { PanelArea } from "../components/PanelArea";
import { PhotoGrid } from "../components/PhotoGrid";
import { SearchPalette } from "../components/SearchPalette";
import { ToolBar } from "../components/ToolBar";
import { ToolSheet } from "../components/ToolSheet";
import { WorkspaceTabs } from "../components/WorkspaceTabs";
import { useCopyKeys } from "../hooks/useCopyKeys";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useHasRoom, useIsPhone } from "../hooks/useIsPhone";
import { useKeymap } from "../hooks/useKeymap";
import { useWorkspace } from "../hooks/useWorkspace";
import { editorSearch } from "../lib/address";
import { workspaceAtom } from "../lib/workspace-atoms";

export const Route = createFileRoute("/")({
  component: App,
  validateSearch: editorSearch,
});

function GalleryContainer() {
  useDirectory();
  const gallery = useGallery();
  useCopyKeys();
  const isPhone = useIsPhone();
  const hasRoom = useHasRoom(gallery.files.length > 0);
  const { workspace, place } = useWorkspace();
  const enter = useAtomSet(workspaceAtom);
  const current = isPhone ? workspace : place;
  useEffect(() => enter(current), [enter, current]);

  useKeymap("navigateNext", () => {
    if (gallery.files.length === 0) return;
    gallery.navigateNext();
  });
  useKeymap("navigatePrevious", () => {
    if (gallery.files.length === 0) return;
    gallery.navigatePrevious();
  });
  useKeymap("selectFirst", () => {
    if (gallery.files.length === 0) return;
    gallery.selectFile(0);
  });
  useKeymap("selectLast", () => {
    if (gallery.files.length === 0) return;
    gallery.selectFile(gallery.files.length - 1);
  });

  return (
    <div className="bg-body text-secondary flex h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <ToolBar />
      <DriveBrowser />
      <ExportDialog />
      {isPhone ? <PhoneLayout /> : <WideLayout />}
      {hasRoom && <StudioFooter current="Fade" />}
      <WorkspaceTabs />
      <SearchPalette />
    </div>
  );
}

/** The photo, and under it the tools or the other photos. */
function PhoneLayout() {
  const { workspace } = useWorkspace();
  const { files } = useGallery();
  const isBrowsing = workspace === "library" && files.length > 0;
  return (
    <>
      {isBrowsing ? <PhotoGrid /> : <MainViewer />}
      {workspace ? (
        <ToolSheet workspace={workspace} />
      ) : (
        <div className="border-border flex h-20 shrink-0 border-t">
          <Filmstrip />
        </div>
      )}
    </>
  );
}

/** The photo among its panels, or all photos to choose one from. */
function WideLayout() {
  const { place, openPlace } = useWorkspace();
  const { files } = useGallery();
  const isBrowsing = place === "library" && files.length > 0;
  return (
    <PanelArea place={place}>
      {isBrowsing ? (
        <PhotoGrid onOpen={() => openPlace("edit")} />
      ) : (
        <MainViewer />
      )}
    </PanelArea>
  );
}

function App() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <GalleryContainer />
    </Suspense>
  );
}
