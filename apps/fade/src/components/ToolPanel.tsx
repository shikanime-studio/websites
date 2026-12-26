import type { Workspace } from "../lib/workspaces";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import * as stylex from "@stylexjs/stylex";
import { Fragment, Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { usePanels } from "../hooks/usePanels";
import { isDriveConnectedAtom } from "../lib/drive-atoms";
import { activeEditsAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { WorkspaceLabels } from "../lib/workspaces";
import { Histogram } from "./Histogram";
import { toolsOf } from "./workspace-tools";

const styles = stylex.create({
  scopes: { flexShrink: 0, overflow: "hidden" },
});

/** Beside the photo: its levels, and every tool of the workspace. */
export function ToolPanel({ workspace }: { workspace: Workspace }) {
  const { selectedFile } = useGallery();
  const { shown } = usePanels();
  const isPhoto = selectedFile?.mimeType?.startsWith("image/") ?? false;

  return (
    <aside
      aria-label={WorkspaceLabels[workspace]}
      className="bg-surface border-border flex w-70 shrink-0 flex-col border-l"
    >
      {shown.scopes && isPhoto && (
        <div className="border-border border-b p-4">
          <Card height={96} padding={0} xstyle={styles.scopes}>
            <Histogram className="h-full" />
          </Card>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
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
    </aside>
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
