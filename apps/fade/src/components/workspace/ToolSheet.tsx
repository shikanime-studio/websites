import type { FileItem } from "../../lib/photos/fs";
import type { Tool } from "../../lib/workspace/tools";
import type { Workspace } from "../../lib/workspace/workspaces";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { X } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useTroublesIn } from "../../hooks/troubles/useTroublesIn";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { AloneContext } from "../../lib/alone-context";
import {
  hasLayerAtom,
  hasMaskAtom,
  isLoadingEditsAtom,
} from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { phoneToolOf, toolsOf } from "../../lib/workspace/tools";
import {
  frameToolAtom,
  isFrameTool,
  shownToolAtom,
} from "../../lib/workspace/workspace-atoms";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { Needing } from "../attention/Needing";
import { Explain } from "../controls/Explain";
import { StepGraph } from "../edits/StepGraph";
import { TroubleList } from "../troubles/TroubleList";

interface ToolSheetProps {
  workspace: Workspace;
  /** For one that is not always there. */
  onClose?: (() => void) | undefined;
}

/** What a workspace has for this photo, and which of it is open. */
function useSheetTools(workspace: Workspace, file: FileItem | null) {
  const atHand = {
    hasLayer: useAtomValue(hasLayerAtom),
    hasMask: useAtomValue(hasMaskAtom),
    isPhone: true,
  };
  const taken = useAtomValue(shownToolAtom);
  const all = useTools();
  if (!file) return null;
  const tools = toolsOf(workspace, all, file, atHand);
  const wanted = phoneToolOf(workspace, all, taken[workspace])?.id;
  const tool = tools.find(({ id }) => id === wanted) ?? tools[0];
  return tool ? { file, tools, tool } : null;
}

/** The tools of a workspace on a phone: one at a time, under the photo. */
export function ToolSheet({ workspace, onClose }: ToolSheetProps) {
  const t = useWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const told = useTroublesIn()(workspace).filter((one) => !one.isToldThere);
  const sheet = useSheetTools(workspace, useGallery().selectedFile);
  if (!sheet) return null;
  const { file, tools, tool } = sheet;
  return (
    <section
      key={workspace}
      aria-label={t(`workspace.${workspace}`)}
      className="bg-surface border-border animate-sheet-in flex max-h-[48dvh] shrink-0 flex-col border-t"
    >
      {isEditGroup(workspace) && <StepGraph />}
      {tools.length > 1 && (
        <ToolTabs {...{ workspace, tools, tool, onClose }} />
      )}
      <div
        key={tool.id}
        id="fade-tool"
        role="group"
        aria-label={t("workspace.tools", {
          workspace: t(`workspace.${workspace}`),
        })}
        aria-busy={isLoading}
        className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4"
      >
        {told.length > 0 && <TroubleList troubles={told} />}
        <Part>
          <AloneContext value>
            {isEditGroup(workspace) ? (
              <Needing of="edits">{tool.render(file)}</Needing>
            ) : (
              tool.render(file)
            )}
          </AloneContext>
        </Part>
      </div>
    </section>
  );
}

function ToolTabs({
  workspace,
  tools,
  tool,
  onClose,
}: ToolSheetProps & { tools: readonly Tool[]; tool: Tool }) {
  const t = useWords();
  const titleOf = useTitles();
  const take = useAtomSet(shownToolAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const show = (next: string) => {
    take({ workspace, tool: next });
    if (workspace !== "frame") return;
    holdFrameTool(isFrameTool(next) ? next : null);
  };
  return (
    <div className="border-border flex shrink-0 items-center border-b px-2">
      <div className="min-w-0 flex-1">
        <TabList
          aria-label={t("workspace.toolsOf", {
            workspace: t(`workspace.${workspace}`),
          })}
          role="tablist"
          value={tool.id}
          onChange={show}
        >
          {tools.map(({ id, label }) => {
            const Icon = toolIcon(id);
            return (
              <Tab
                key={id}
                value={id}
                label={titleOf(label)}
                icon={<Icon aria-hidden className="h-4 w-4" />}
                panelId="fade-tool"
              />
            );
          })}
        </TabList>
      </div>
      <Explain id={tool.id} name={titleOf(tool.label)} />
      {onClose && <CloseKey onClose={onClose} />}
    </div>
  );
}

function CloseKey({ onClose }: { onClose: () => void }) {
  const t = useWords();
  return (
    <StudioIconButton
      icon={<X aria-hidden className="h-4 w-4" />}
      label={t("details.close")}
      onClick={onClose}
      size="sm"
      variant="ghost"
    />
  );
}
