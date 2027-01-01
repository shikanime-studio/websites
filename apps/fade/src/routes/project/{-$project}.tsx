import {
  RegistryContext,
  useAtomInitialValues,
  useAtomSet,
} from "@effect/atom-react";
import { PageId, StudioLoading } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Suspense, use, useEffect } from "react";
import { GroupDialog } from "../../components/groups/GroupDialog";
import { TabBar } from "../../components/navigation/TabBar";
import { UnderPhoto } from "../../components/presets/UnderPhoto";
import { AllPhotos } from "../../components/workspace/AllPhotos";
import { EditTabs } from "../../components/workspace/EditTabs";
import { OnePhoto } from "../../components/workspace/OnePhoto";
import { PanelArea } from "../../components/workspace/PanelArea";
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
import { isOnOnePhoto } from "../../lib/shortcuts/among-photos";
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

/** The keys that go from one photo to another. */
function useWayKeys() {
  const { files, navigateNext, navigatePrevious, selectFile } = useGallery();
  // Photos that are put against each other use the same keys.
  const one = { enabled: isOnOnePhoto, conflictBehavior: "allow" } as const;
  const ifAny = (go: () => void) => () => {
    if (files.length > 0) go();
  };
  useHotkey(shortcuts.navigateNext, ifAny(navigateNext), one);
  useHotkey(shortcuts.navigatePrevious, ifAny(navigatePrevious), one);
  useHotkey(
    shortcuts.selectFirst,
    ifAny(() => selectFile(0)),
    one,
  );
  useHotkey(
    shortcuts.selectLast,
    ifAny(() => selectFile(files.length - 1)),
    one,
  );
}

function GalleryContainer() {
  useWayKeys();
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

  return (
    <div className="work-area bg-body text-secondary flex h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <ToolBar />
      <main className="flex min-h-0 flex-1 flex-col" id={PageId}>
        {isPhone ? <PhoneLayout /> : <PanelArea />}
      </main>
      {!isPhone && <GroupDialog />}
      <TabBar place={place} />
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

/** The photo and its tools under it, or all photos. */
function PhoneLayout() {
  const { workspace } = useWorkspace();
  if (workspace === "library") return <AllPhotos />;
  return (
    <>
      <OnePhoto />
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
    // It is the whole page, so the page that failed takes its place.
    // eslint-disable-next-line studio/one-wait
    <Suspense fallback={<Opening />}>
      <ProjectInAddress />
    </Suspense>
  );
}
