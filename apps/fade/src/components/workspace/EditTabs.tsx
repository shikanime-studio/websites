import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { GroupTabAttribute } from "../../hooks/workspace/useToolDrag";
import { useTools } from "../../hooks/workspace/useTools";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { phoneToolOf } from "../../lib/workspace/tools";
import {
  frameToolAtom,
  isFrameTool,
  shownToolAtom,
} from "../../lib/workspace/workspace-atoms";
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
  const taken = useAtomValue(shownToolAtom);
  const tools = useTools();

  const select = (next: Workspace) => {
    const isOpen = next === workspace;
    open(isOpen ? undefined : next);
    // There is no room for a button that starts it as well.
    if (next !== "frame" || isOpen) return;
    const tool = phoneToolOf(next, tools, taken.frame)?.id;
    if (isFrameTool(tool)) holdFrameTool(tool);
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
            className="text-secondary aria-expanded:text-primary flex h-10 min-w-0 flex-auto cursor-pointer items-center justify-center gap-1.5 font-mono text-xs uppercase -outline-offset-2 select-none focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 aria-expanded:shadow-[inset_0_2px_0_var(--color-accent)]"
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
