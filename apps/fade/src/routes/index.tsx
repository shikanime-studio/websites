import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomMount, useAtomSet } from "@effect/atom-react";
import { StudioFooter } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { Suspense, useEffect } from "react";
import { AssistantExport } from "../components/AssistantExport";
import { DriveBrowser } from "../components/DriveBrowser";
import { Filmstrip } from "../components/Filmstrip";
import { MainViewer } from "../components/MainViewer";
import { PanelBar } from "../components/PanelBar";
import { PhotoGrid } from "../components/PhotoGrid";
import { StepGraph } from "../components/StepGraph";
import { ToolBar } from "../components/ToolBar";
import { ToolPanel } from "../components/ToolPanel";
import { ToolSheet } from "../components/ToolSheet";
import { VersionsPanel } from "../components/VersionsPanel";
import { WorkspaceTabs } from "../components/WorkspaceTabs";
import { useCopyKeys } from "../hooks/useCopyKeys";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useHasRoom, useIsPhone } from "../hooks/useIsPhone";
import { useKeymap } from "../hooks/useKeymap";
import { usePanels } from "../hooks/usePanels";
import { useWorkspace } from "../hooks/useWorkspace";
import { assistantLinkAtom } from "../lib/assistant-atoms";
import { syncAtom } from "../lib/drive-atoms";
import { editSessionAtom } from "../lib/edit-session";
import { workspaceAtom } from "../lib/workspace-atoms";
import { hasSteps, Workspaces } from "../lib/workspaces";

/** An address of another version of Fade, or a mistyped one, still opens. */
const oneOf = <const Values extends readonly string[]>(values: Values) =>
  Schema.optional(
    Schema.UndefinedOr(Schema.Literals(values)).pipe(
      Schema.catchDecoding(() => Effect.succeedSome(undefined)),
    ),
  );

export const Route = createFileRoute("/")({
  component: App,
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      workspace: oneOf(Workspaces),
      modal: oneOf(["settings", "fullscreen", "versions", "drive"]),
    }),
  ),
});

function GalleryContainer() {
  useDirectory();
  const gallery = useGallery();
  useAtomMount(assistantLinkAtom);
  useAtomMount(editSessionAtom);
  useAtomMount(syncAtom);
  useCopyKeys();
  const isPhone = useIsPhone();
  const hasRoom = useHasRoom(gallery.files.length > 0);
  const { workspace } = useWorkspace();
  const enter = useAtomSet(workspaceAtom);
  useEffect(() => enter(workspace), [enter, workspace]);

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
      <AssistantExport />
      <DriveBrowser />
      {isPhone ? <PhoneLayout /> : <WideLayout />}
      {hasRoom && <StudioFooter current="Fade" />}
      <WorkspaceTabs />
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
        <div className="border-border flex shrink-0 border-t">
          <Filmstrip />
        </div>
      )}
    </>
  );
}

/** The photo between its panels, those that are switched on. */
function WideLayout() {
  const { workspace = "color" } = useWorkspace();
  const { shown } = usePanels();
  return (
    <>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {shown.versions && <VersionsPanel />}
        <div className="flex min-w-0 flex-1 flex-col">
          <MainViewer />
          {shown.steps && hasSteps(workspace) && <StepGraph />}
        </div>
        {shown.tools && <ToolPanel workspace={workspace} />}
      </div>
      <PanelBar workspace={workspace} />
    </>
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
