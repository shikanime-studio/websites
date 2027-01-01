import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet } from "@effect/atom-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { GroupTabAttribute } from "../../hooks/workspace/useToolDrag";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { frameToolOf } from "../../lib/workspace/group-frame-tool";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { Workspaces } from "../../lib/workspace/workspaces";

const ForPhotos = Workspaces.filter((id) => id !== "library");

/**
 * What is done with a photo, or the ticked ones, on a phone held upright: a row
 * of its own over the pages, which are the same everywhere. A second tap on the
 * open one leaves only the photo.
 */
export function EditTabs() {
  const t = useWords();
  const { workspace, open } = useWorkspace();
  const { selectedFile } = useGallery();
  const holdFrameTool = useAtomSet(frameToolAtom);

  const select = (next: Workspace) => {
    const isOpen = next === workspace;
    open(isOpen ? undefined : next);
    holdFrameTool(isOpen ? null : frameToolOf(next));
  };

  return (
    <nav
      aria-label={t("workspaces")}
      className="bg-surface border-border flex shrink-0 border-t"
    >
      {ForPhotos.map((id) => {
        const Icon = WorkspaceIcons[id];
        return (
          <button
            key={id}
            {...{ [GroupTabAttribute]: id }}
            aria-expanded={id === workspace}
            className="text-secondary aria-expanded:text-primary flex h-12 min-w-0 flex-auto cursor-pointer flex-col items-center justify-center gap-1 font-mono text-xs tracking-tighter uppercase -outline-offset-2 select-none focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 aria-expanded:shadow-[inset_0_2px_0_var(--color-accent)]"
            disabled={!selectedFile}
            onClick={() => select(id)}
            type="button"
          >
            <Icon aria-hidden className="h-4 w-4 shrink-0" />
            {t(`workspace.${id}`)}
          </button>
        );
      })}
    </nav>
  );
}
