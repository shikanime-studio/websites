import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomMount, useAtomValue } from "@effect/atom-react";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { Suspense } from "react";
import { AssistantExport } from "../components/AssistantExport";
import { Filmstrip } from "../components/Filmstrip";
import { MainViewer } from "../components/MainViewer";
import { Sidebar } from "../components/Sidebar";
import { ToolBar } from "../components/ToolBar";
import { ToolSheet } from "../components/ToolSheet";
import { ToolTabs } from "../components/ToolTabs";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone } from "../hooks/useIsPhone";
import { useKeymap } from "../hooks/useKeymap";
import { assistantLinkAtom } from "../lib/assistant-atoms";
import { editSessionAtom } from "../lib/edit-session";
import { toolAtom } from "../lib/tool-atoms";

export const Route = createFileRoute("/")({
  component: App,
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      modal: Schema.optional(
        Schema.Literals(["settings", "fullscreen", "export"]),
      ),
    }),
  ),
});

function GalleryContainer() {
  useDirectory();
  const gallery = useGallery();
  useAtomMount(assistantLinkAtom);
  useAtomMount(editSessionAtom);
  const isPhone = useIsPhone();
  const tool = useAtomValue(toolAtom);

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
      {isPhone ? (
        <>
          <MainViewer />
          {/* A tool takes the place of the other photos while it is in hand. */}
          {tool ? <ToolSheet /> : <Filmstrip />}
          <ToolTabs />
        </>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <MainViewer />
            <Sidebar />
          </div>
          <Filmstrip />
        </>
      )}
    </div>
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
