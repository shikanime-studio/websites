import type { Workspace } from "../lib/workspaces";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { Fragment, Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { isDriveConnectedAtom } from "../lib/drive-atoms";
import { activeEditsAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { WorkspaceLabels } from "../lib/workspaces";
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
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const hasLayer = useAtomValue(selectedLayerAtom) !== null;
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  if (!selectedFile) return <EmptyState title="No image selected" isCompact />;

  return (
    <div
      role="group"
      aria-label={`${WorkspaceLabels[workspace]} tools`}
      aria-busy={isLoading}
    >
      {toolsOf(workspace, selectedFile, { hasLayer, hasDrive }).map(
        ({ id, render }) => (
          <Fragment key={id}>{render(selectedFile)}</Fragment>
        ),
      )}
    </div>
  );
}
