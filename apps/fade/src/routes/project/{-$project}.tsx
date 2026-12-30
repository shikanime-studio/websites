import {
  RegistryContext,
  useAtomInitialValues,
  useAtomSet,
} from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Suspense, use, useEffect } from "react";
import { AskBar } from "../../components/ask/AskBar";
import { GroupDialog } from "../../components/groups/GroupDialog";
import { LibraryBar } from "../../components/library/LibraryBar";
import { TabBar } from "../../components/navigation/TabBar";
import { ChosenBar } from "../../components/photos/ChosenBar";
import { MainViewer } from "../../components/photos/MainViewer";
import { PhotoGrid } from "../../components/photos/PhotoGrid";
import { UnderPhoto } from "../../components/presets/UnderPhoto";
import { EditTabs } from "../../components/workspace/EditTabs";
import { PanelArea } from "../../components/workspace/PanelArea";
import { SearchPalette } from "../../components/workspace/SearchPalette";
import { ToolBar } from "../../components/workspace/ToolBar";
import { ToolSheet } from "../../components/workspace/ToolSheet";
import { useCopyKeys } from "../../hooks/edits/useCopyKeys";
import { useFilterInAddress } from "../../hooks/library/useFilterInAddress";
import { useChoiceKeys } from "../../hooks/photos/useChoiceKeys";
import { useGallery } from "../../hooks/photos/useGallery";
import { usePhotoInAddress } from "../../hooks/projects/usePhotoInAddress";
import { useProjectInAddress } from "../../hooks/projects/useProjectInAddress";
import { useRatingKeys } from "../../hooks/ratings/useRatingKeys";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { editorSearch } from "../../lib/address";
import { watchEffects } from "../../lib/effects/slow-effects";
import { ownViewers } from "../../lib/photos/own-viewers";
import { ownViewersAtom } from "../../lib/photos/viewer-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { ownPanels } from "../../lib/workspace/own-panels";
import { ownPlaces } from "../../lib/workspace/own-places";
import { ownTools } from "../../lib/workspace/own-tools";
import { ownPanelsAtom } from "../../lib/workspace/panel-atoms";
import { ownPlacesAtom } from "../../lib/workspace/places";
import { ownToolsAtom } from "../../lib/workspace/tools";
import { workspaceAtom } from "../../lib/workspace/workspace-atoms";
import { placeOf } from "../../lib/workspace/workspaces";

export const Route = createFileRoute("/project/{-$project}")({
  component: Editor,
  validateSearch: editorSearch,
});

function GalleryContainer() {
  const gallery = useGallery();
  useCopyKeys();
  useChoiceKeys();
  useRatingKeys();
  const isPhone = useIsPhone();
  const { workspace, place } = useWorkspace();
  const enter = useAtomSet(workspaceAtom);
  const current = isPhone ? workspace : place;
  useEffect(() => enter(current), [enter, current]);
  usePhotoInAddress();
  useFilterInAddress();

  useHotkey(shortcuts.navigateNext, () => {
    if (gallery.files.length === 0) return;
    gallery.navigateNext();
  });
  useHotkey(shortcuts.navigatePrevious, () => {
    if (gallery.files.length === 0) return;
    gallery.navigatePrevious();
  });
  useHotkey(shortcuts.selectFirst, () => {
    if (gallery.files.length === 0) return;
    gallery.selectFile(0);
  });
  useHotkey(shortcuts.selectLast, () => {
    if (gallery.files.length === 0) return;
    gallery.selectFile(gallery.files.length - 1);
  });

  return (
    <div className="work-area bg-body text-secondary flex h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <ToolBar />
      {isPhone ? <PhoneLayout /> : <PanelArea />}
      {!isPhone && <GroupDialog />}
      <TabBar place={place} />
      <SearchPalette />
    </div>
  );
}

/** The project that the address says, which may take a moment to open. */
function ProjectInAddress() {
  const { project } = Route.useParams();
  const standing = useProjectInAddress(project);
  if (standing._tag === "opening") return <Opening />;
  if (standing._tag === "nothing") return <Navigate to="/" replace />;
  if (standing._tag === "elsewhere") {
    return (
      <Navigate
        to="/project/{-$project}"
        params={{ project: standing.project }}
        search={(prev) => prev}
        replace
      />
    );
  }
  return <GalleryContainer />;
}

function Opening() {
  return (
    <div className="work-area h-dvh">
      <StudioLoading size="lg" />
    </div>
  );
}

/** The photo, and under it the tools or the other photos. */
function PhoneLayout() {
  const { workspace, openPlace } = useWorkspace();
  const { files } = useGallery();
  const isBrowsing = workspace === "library" && files.length > 0;
  return (
    <>
      {workspace === "library" && <LibraryBar />}
      {isBrowsing ? (
        <PhotoGrid onOpen={() => openPlace("edit")} />
      ) : (
        <MainViewer />
      )}
      {!isBrowsing && <AskBar />}
      <ChosenBar isBrowsing={isBrowsing} />
      {workspace ? <ToolSheet workspace={workspace} /> : <UnderPhoto />}
      {placeOf(workspace) === "edit" && <EditTabs />}
    </>
  );
}

function Editor() {
  useAtomInitialValues([
    [ownPlacesAtom, ownPlaces],
    [ownPanelsAtom, ownPanels],
    [ownViewersAtom, ownViewers],
    [ownToolsAtom, ownTools],
  ]);
  const registry = use(RegistryContext);
  useEffect(() => watchEffects(registry), [registry]);
  return (
    <Suspense fallback={<Opening />}>
      <ProjectInAddress />
    </Suspense>
  );
}
