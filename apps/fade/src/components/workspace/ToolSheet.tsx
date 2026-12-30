import type { Tool } from "../../lib/workspace/tools";
import type { Workspace } from "../../lib/workspace/workspaces";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton, StudioLoading } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { AloneContext } from "../../lib/alone-context";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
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

/** The tools of a workspace on a phone: one at a time, under the photo. */
export function ToolSheet({
  workspace,
  onClose,
}: {
  workspace: Workspace;
  /** For one that is not always there. */
  onClose?: () => void;
}) {
  const t = useWords();
  const modules = useModuleWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const hasLayer = useAtomValue(hasLayerAtom);
  const hasMask = useAtomValue(hasMaskAtom);
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  const [taken, take] = useAtom(shownToolAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const all = useTools();
  if (!selectedFile) return null;

  const atHand = { hasLayer, hasMask, hasDrive, isPhone: true };
  const tools = toolsOf(workspace, all, selectedFile, atHand);
  const wanted = phoneToolOf(workspace, all, taken[workspace])?.id;
  const tool = tools.find(({ id }) => id === wanted) ?? tools[0];
  if (!tool) return null;
  const nameOf = ({ label }: Tool) =>
    typeof label === "string" ? t(label) : modules.label(label);

  return (
    <section
      key={workspace}
      aria-label={t(`workspace.${workspace}`)}
      className="bg-surface border-border animate-sheet-in flex max-h-[48dvh] shrink-0 flex-col border-t"
    >
      {isEditGroup(workspace) && <StepGraph />}
      {tools.length > 1 && (
        <div className="border-border flex shrink-0 items-center border-b px-2">
          <div className="min-w-0 flex-1">
            <TabList
              aria-label={t("workspace.toolsOf", {
                workspace: t(`workspace.${workspace}`),
              })}
              role="tablist"
              value={tool.id}
              onChange={(next) => {
                take({ workspace, tool: next });
                if (workspace !== "frame") return;
                holdFrameTool(isFrameTool(next) ? next : null);
              }}
            >
              {tools.map((one) => {
                const Icon = toolIcon(one.id);
                return (
                  <Tab
                    key={one.id}
                    value={one.id}
                    label={nameOf(one)}
                    icon={<Icon aria-hidden className="h-4 w-4" />}
                    panelId="fade-tool"
                  />
                );
              })}
            </TabList>
          </div>
          <Explain id={tool.id} name={nameOf(tool)} />
          {onClose && (
            <StudioIconButton
              icon={<X aria-hidden className="h-4 w-4" />}
              label={t("details.close")}
              onClick={onClose}
              size="sm"
              variant="ghost"
            />
          )}
        </div>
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
        <Suspense fallback={<StudioLoading />}>
          <AloneContext value>
            {isEditGroup(workspace) ? (
              <Needing of="edits">{tool.render(selectedFile)}</Needing>
            ) : (
              tool.render(selectedFile)
            )}
          </AloneContext>
        </Suspense>
      </div>
    </section>
  );
}
