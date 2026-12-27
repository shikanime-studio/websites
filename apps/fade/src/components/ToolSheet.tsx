import type { Workspace } from "../lib/workspaces";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { useWords } from "../i18n/messages";
import { useModuleWords } from "../i18n/module-words";
import { AloneContext } from "../lib/alone-context";
import { isDriveConnectedAtom } from "../lib/drive-atoms";
import { activeEditsAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { frameToolAtom, shownToolAtom } from "../lib/workspace-atoms";
import { hasSteps } from "../lib/workspaces";
import { toolIcon } from "./icons";
import { StepGraph } from "./StepGraph";
import { firstToolOf, toolsOf } from "./workspace-tools";

/** The tools of a workspace on a phone: one at a time, under the photo. */
export function ToolSheet({ workspace }: { workspace: Workspace }) {
  const t = useWords();
  const modules = useModuleWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const hasLayer = useAtomValue(selectedLayerAtom) !== null;
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  const [taken, take] = useAtom(shownToolAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  if (!selectedFile) return null;

  const tools = toolsOf(workspace, selectedFile, { hasLayer, hasDrive });
  const wanted = taken[workspace] ?? firstToolOf(workspace).id;
  const tool = tools.find(({ id }) => id === wanted) ?? tools[0]!;

  return (
    <section
      key={workspace}
      aria-label={t(`workspace.${workspace}`)}
      className="bg-surface border-border animate-sheet-in flex max-h-[48dvh] shrink-0 flex-col border-t"
    >
      {hasSteps(workspace) && <StepGraph />}
      {tools.length > 1 && (
        <div className="border-border shrink-0 border-b px-2">
          <TabList
            aria-label={t("workspace.toolsOf", {
              workspace: t(`workspace.${workspace}`),
            })}
            role="tablist"
            value={tool.id}
            onChange={(next) => {
              take({ workspace, tool: next });
              if (workspace !== "frame") return;
              holdFrameTool(next === "crop" || next === "heal" ? next : null);
            }}
          >
            {tools.map(({ id, label }) => {
              const Icon = toolIcon(id);
              return (
                <Tab
                  key={id}
                  value={id}
                  label={typeof label === "string" ? t(label) : modules.label(label)}
                  icon={<Icon aria-hidden className="h-4 w-4" />}
                  panelId="fade-tool"
                />
              );
            })}
          </TabList>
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
        <Suspense
          fallback={
            <div className="flex justify-center py-6">
              <Spinner size="md" shade="subtle" />
            </div>
          }
        >
          <AloneContext value>{tool.render(selectedFile)}</AloneContext>
        </Suspense>
      </div>
    </section>
  );
}
