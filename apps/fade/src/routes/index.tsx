import {
  RegistryContext,
  useAtom,
  useAtomInitialValues,
  useAtomSet,
  useAtomSuspense,
  useAtomValue,
} from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Suspense, use, useEffect } from "react";
import { ExportDialog } from "../components/export/ExportDialog";
import { ChosenBar } from "../components/photos/ChosenBar";
import { Filmstrip } from "../components/photos/Filmstrip";
import { MainViewer } from "../components/photos/MainViewer";
import { PhotoGrid } from "../components/photos/PhotoGrid";
import { OnePhoto } from "../components/workspace/OnePhoto";
import { PanelArea } from "../components/workspace/PanelArea";
import { SearchPalette } from "../components/workspace/SearchPalette";
import { ToolBar } from "../components/workspace/ToolBar";
import { ToolSheet } from "../components/workspace/ToolSheet";
import { WorkspaceTabs } from "../components/workspace/WorkspaceTabs";
import { useCopyKeys } from "../hooks/edits/useCopyKeys";
import { useChoiceKeys } from "../hooks/photos/useChoiceKeys";
import { useGallery } from "../hooks/photos/useGallery";
import { useIsPhone } from "../hooks/useIsPhone";
import { useKeymap } from "../hooks/useKeymap";
import { useWorkspace } from "../hooks/workspace/useWorkspace";
import { editorSearch } from "../lib/address";
import { watchEffects } from "../lib/effects/slow-effects";
import { ownViewers } from "../lib/photos/own-viewers";
import { ownViewersAtom } from "../lib/photos/viewer-atoms";
import { placesAtom } from "../lib/plugins/plugin-atoms";
import {
  choosesFirstAtom,
  isArrivingAtom,
} from "../lib/projects/project-atoms";
import { openPlaceAtom, waitingFolderAtom } from "../lib/ui-atoms";
import { ownPanels } from "../lib/workspace/own-panels";
import { ownPlaces } from "../lib/workspace/own-places";
import { ownTools } from "../lib/workspace/own-tools";
import { ownPanelsAtom } from "../lib/workspace/panel-atoms";
import { ownPlacesAtom } from "../lib/workspace/places";
import { ownToolsAtom } from "../lib/workspace/tools";
import { workspaceAtom } from "../lib/workspace/workspace-atoms";

export const Route = createFileRoute("/")({
  component: App,
  validateSearch: editorSearch,
});

function GalleryContainer() {
  const gallery = useGallery();
  useCopyKeys();
  useChoiceKeys();
  const isPhone = useIsPhone();
  const { workspace, place } = useWorkspace();
  const enter = useAtomSet(workspaceAtom);
  const current = isPhone ? workspace : place;
  useEffect(() => enter(current), [enter, current]);
  const isLeaving = useGoesToProjects();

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

  if (isLeaving) return <Navigate to="/projects" replace />;
  return (
    <div className="work-area bg-body text-secondary flex h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <ToolBar />
      <ExportDialog />
      {isPhone ? <PhoneLayout /> : <WideLayout />}
      <WorkspaceTabs />
      <SearchPalette />
    </div>
  );
}

/** With nothing open, or on a new visit that was not to a certain page. */
function useGoesToProjects(): boolean {
  const place = useAtomValue(openPlaceAtom);
  const waiting = useAtomValue(waitingFolderAtom);
  const choosesFirst = useAtomSuspense(choosesFirstAtom).value;
  const [isArriving, setIsArriving] = useAtom(isArrivingAtom);
  const { workspace, modal } = Route.useSearch();
  const isBare = workspace === undefined && modal === undefined;
  const isLeaving =
    (place === null && waiting === null) ||
    (isArriving && isBare && choosesFirst);
  useEffect(() => {
    if (!isLeaving) setIsArriving(false);
  }, [isLeaving, setIsArriving]);
  return isLeaving;
}

/** The photo, and under it the tools or the other photos. */
function PhoneLayout() {
  const { workspace } = useWorkspace();
  const { files } = useGallery();
  const isBrowsing = workspace === "library" && files.length > 0;
  return (
    <>
      {isBrowsing ? <PhotoGrid /> : <MainViewer />}
      <ChosenBar isBrowsing={isBrowsing} />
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

/** What the place has in its middle, among its panels. */
function WideLayout() {
  const { place } = useWorkspace();
  const places = useAtomValue(placesAtom);
  const { Middle = OnePhoto } = places.find(({ id }) => id === place) ?? {};
  return (
    <PanelArea>
      <Middle />
    </PanelArea>
  );
}

function App() {
  useAtomInitialValues([
    [ownPlacesAtom, ownPlaces],
    [ownPanelsAtom, ownPanels],
    [ownViewersAtom, ownViewers],
    [ownToolsAtom, ownTools],
  ]);
  const registry = use(RegistryContext);
  useEffect(() => watchEffects(registry), [registry]);
  return (
    <Suspense
      fallback={
        <div className="work-area h-dvh">
          <StudioLoading size="lg" />
        </div>
      }
    >
      <GalleryContainer />
    </Suspense>
  );
}
