import {
  RegistryContext,
  useAtom,
  useAtomInitialValues,
  useAtomSet,
  useAtomSuspense,
  useAtomValue,
} from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { useHotkey } from "@tanstack/react-hotkeys";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Suspense, use, useEffect } from "react";
import { AskBar } from "../components/ask/AskBar";
import { GroupDialog } from "../components/groups/GroupDialog";
import { LibraryBar } from "../components/library/LibraryBar";
import { TabBar } from "../components/navigation/TabBar";
import { ChosenBar } from "../components/photos/ChosenBar";
import { MainViewer } from "../components/photos/MainViewer";
import { PhotoGrid } from "../components/photos/PhotoGrid";
import { UnderPhoto } from "../components/presets/UnderPhoto";
import { EditTabs } from "../components/workspace/EditTabs";
import { PanelArea } from "../components/workspace/PanelArea";
import { SearchPalette } from "../components/workspace/SearchPalette";
import { ToolBar } from "../components/workspace/ToolBar";
import { ToolSheet } from "../components/workspace/ToolSheet";
import { useCopyKeys } from "../hooks/edits/useCopyKeys";
import { useChoiceKeys } from "../hooks/photos/useChoiceKeys";
import { useGallery } from "../hooks/photos/useGallery";
import { useRatingKeys } from "../hooks/ratings/useRatingKeys";
import { useIsPhone } from "../hooks/useIsPhone";
import { useWorkspace } from "../hooks/workspace/useWorkspace";
import { wordIn } from "../i18n/messages";
import { editorSearch } from "../lib/address";
import { SITE } from "../lib/config";
import { watchEffects } from "../lib/effects/slow-effects";
import { ownViewers } from "../lib/photos/own-viewers";
import { ownViewersAtom } from "../lib/photos/viewer-atoms";
import {
  choosesFirstAtom,
  isArrivingAtom,
} from "../lib/projects/project-atoms";
import { shortcuts } from "../lib/shortcuts/shortcuts";
import { openPlaceAtom, waitingFolderAtom } from "../lib/ui-atoms";
import { ownPanels } from "../lib/workspace/own-panels";
import { ownPlaces } from "../lib/workspace/own-places";
import { ownTools } from "../lib/workspace/own-tools";
import { ownPanelsAtom } from "../lib/workspace/panel-atoms";
import { ownPlacesAtom } from "../lib/workspace/places";
import { ownToolsAtom } from "../lib/workspace/tools";
import { workspaceAtom } from "../lib/workspace/workspace-atoms";
import { placeOf } from "../lib/workspace/workspaces";

const APP_NAME = "Fade";

export const Route = createFileRoute("/")({
  component: App,
  validateSearch: editorSearch,
  head: () => {
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: APP_NAME,
      title: `${APP_NAME} — ${studioWords[language]["purpose.Fade"]}`,
      description: wordIn(language, "app.description"),
      language,
    });
  },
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
  const isLeaving = useGoesToProjects();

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

  if (isLeaving) return <Navigate to="/projects" replace />;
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
