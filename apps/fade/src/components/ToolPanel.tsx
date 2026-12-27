import type { ReactNode } from "react";
import type { Workspace } from "../lib/workspaces";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { Suspense, useRef } from "react";
import { useGallery } from "../hooks/useGallery";
import { useSought } from "../hooks/useSought";
import { useWords } from "../i18n/messages";
import { isDriveConnectedAtom } from "../lib/drive-atoms";
import { activeEditsAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { toolsOf } from "./workspace-tools";

/** Every tool of the workspace, one under the other. */
export function ToolPanel({ workspace }: { workspace: Workspace }) {
  return (
    <div className="p-4">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center py-10">
            <Spinner size="md" shade="subtle" />
          </div>
        }
      >
        <Tools workspace={workspace} />
      </Suspense>
    </div>
  );
}

function Tools({ workspace }: { workspace: Workspace }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const hasLayer = useAtomValue(selectedLayerAtom) !== null;
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  if (!selectedFile) return <EmptyState title={t("photos.noneSelected")} isCompact />;

  return (
    <div
      role="group"
      aria-label={t("workspace.tools", {
        workspace: t(`workspace.${workspace}`),
      })}
      aria-busy={isLoading}
    >
      {toolsOf(workspace, selectedFile, { hasLayer, hasDrive }).map(
        ({ id, render }) => (
          <Tool key={id} id={id}>
            {render(selectedFile)}
          </Tool>
        ),
      )}
    </div>
  );
}

/** One tool, which the search can lead to. */
function Tool({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, id);
  return (
    <div ref={ref} className="group/tool">
      {children}
    </div>
  );
}
