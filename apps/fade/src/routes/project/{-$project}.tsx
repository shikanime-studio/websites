import {
  RegistryContext,
  useAtomInitialValues,
  useAtomSet,
  useAtomSubscribe,
  useAtomValue,
} from "@effect/atom-react";
import { PageId, StudioLoading } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Suspense, use, useEffect } from "react";
import { DeskSwitcher } from "../../components/desks/DeskSwitcher";
import { GroupDialog } from "../../components/groups/GroupDialog";
import { TabBar } from "../../components/navigation/TabBar";
import { UnderPhoto } from "../../components/presets/UnderPhoto";
import { AllPhotos } from "../../components/workspace/AllPhotos";
import { EditTabs } from "../../components/workspace/EditTabs";
import { OpenedPhoto } from "../../components/workspace/OpenedPhoto";
import { PanelArea } from "../../components/workspace/PanelArea";
import { ToolBar } from "../../components/workspace/ToolBar";
import { ToolSheet } from "../../components/workspace/ToolSheet";
import { useCopyOnLeaving } from "../../hooks/desks/useCopyOnLeaving";
import { useDeskInAddress } from "../../hooks/desks/useDeskInAddress";
import { useCopyKeys } from "../../hooks/edits/useCopyKeys";
import { useFilterInAddress } from "../../hooks/library/useFilterInAddress";
import { useChoiceKeys } from "../../hooks/photos/useChoiceKeys";
import { useGallery } from "../../hooks/photos/useGallery";
import { usePhotoInAddress } from "../../hooks/projects/usePhotoInAddress";
import { useProjectInAddress } from "../../hooks/projects/useProjectInAddress";
import { useRatingKeys } from "../../hooks/ratings/useRatingKeys";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useAskedStep } from "../../hooks/workspace/useAskedStep";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { editorSearch } from "../../lib/address";
import { currentDeskAtom } from "../../lib/desks/desk-atoms";
import { DeskAttribute } from "../../lib/desks/desk-copies";
import { watchEffects } from "../../lib/effects/slow-effects";
import { tickedFilesAtom } from "../../lib/photos/chosen-atoms";
import { ownViewers } from "../../lib/photos/own-viewers";
import { ownViewersAtom } from "../../lib/photos/viewer-atoms";
import { isOnOnePhoto } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { middleAtom } from "../../lib/workspace/middle-atoms";
import { ownPanels } from "../../lib/workspace/own-panels";
import { ownTools } from "../../lib/workspace/own-tools";
import { ownPanelsAtom } from "../../lib/workspace/panel-atoms";
import { AsideId } from "../../lib/workspace/panels";
import { ownToolsAtom } from "../../lib/workspace/tools";
import {
  frameToolAtom,
  isExportingAtom,
  workspaceAtom,
} from "../../lib/workspace/workspace-atoms";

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

/** Tells what draws the photo where one is, and opens it for what works on it. */
function useWhereOneIs() {
  const isPhone = useIsPhone();
  const { workspace, place, middle, show } = useWorkspace();
  const { panel, isShown, change } = usePanels();
  const current = isPhone ? workspace : place;
  const isExporting = isPhone
    ? workspace === "export"
    : [panel(AsideId)].some((one) => one && isShown(one));
  const enter = useAtomSet(workspaceAtom);
  const see = useAtomSet(middleAtom);
  const tellExport = useAtomSet(isExportingAtom);
  useEffect(() => enter(current), [enter, current]);
  useEffect(() => see(middle), [see, middle]);
  useEffect(() => tellExport(isExporting), [tellExport, isExporting]);
  // A link to it, or a phone that was turned on its side with it open.
  const isAskedFor = !isPhone && workspace === "export";
  useEffect(() => {
    if (isAskedFor) change({ _tag: "reveal", place, id: "export" });
    // Once, as it may be folded again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAskedFor]);
  useAtomSubscribe(frameToolAtom, (tool) => {
    if (tool && middle === "all") show("one");
  });
}

function GalleryContainer() {
  useWayKeys();
  useCopyKeys();
  useChoiceKeys();
  useRatingKeys();
  const isPhone = useIsPhone();
  const { place } = useWorkspace();
  useDeskInAddress();
  const desk = useAtomValue(currentDeskAtom)?.id;
  useCopyOnLeaving();
  useWhereOneIs();
  usePhotoInAddress();
  useFilterInAddress();
  useAskedStep();

  return (
    <div
      {...{ [DeskAttribute]: desk }}
      className="work-area bg-body text-secondary flex h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
    >
      <ToolBar />
      <main className="flex min-h-0 flex-1 flex-col" id={PageId}>
        {isPhone ? <PhoneLayout /> : <PanelArea />}
      </main>
      {!isPhone && <GroupDialog />}
      {!isPhone && <DeskSwitcher />}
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
  const { workspace, middle } = useWorkspace();
  const hasTicked = useAtomValue(tickedFilesAtom).length > 0;
  if (middle === "all") {
    return (
      <>
        <AllPhotos />
        {hasTicked && <EditTabs />}
      </>
    );
  }
  return (
    <>
      <OpenedPhoto />
      {workspace ? <ToolSheet workspace={workspace} /> : <UnderPhoto />}
      <EditTabs />
    </>
  );
}

function Editor() {
  useAtomInitialValues([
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
