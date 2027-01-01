import type { ReactNode } from "react";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomValue } from "@effect/atom-react";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { useGallery } from "../../hooks/photos/useGallery";
import { useTroublesIn } from "../../hooks/troubles/useTroublesIn";
import { useAtHand } from "../../hooks/workspace/useAtHand";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { toolsOf } from "../../lib/workspace/tools";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { Needing } from "../attention/Needing";
import { StepGraph } from "../edits/StepGraph";
import { TroubleList } from "../troubles/TroubleList";
import { ToolList } from "./ToolList";

/** The tools of a workspace on a phone, in one list under the photo. */
export function ToolSheet({ workspace }: { workspace: Workspace }) {
  const t = useWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const { selectedFile } = useGallery();
  const all = useTools();
  const atHand = { ...useAtHand(), isPhone: true };
  const told = useTroublesIn()(workspace).filter((one) => !one.isToldThere);
  if (!selectedFile) return null;
  const tools = toolsOf(workspace, all, selectedFile, atHand);
  return (
    <section
      key={workspace}
      aria-label={t(`workspace.${workspace}`)}
      // As high for every group, so that the photo stays where it is.
      className={`bg-surface border-border animate-sheet-in flex shrink-0 flex-col border-t ${
        isEditGroup(workspace) ? "h-[48dvh]" : "max-h-[48dvh]"
      }`}
    >
      {isEditGroup(workspace) && <StepGraph />}
      <div
        role="group"
        aria-label={t("workspace.tools", {
          workspace: t(`workspace.${workspace}`),
        })}
        aria-busy={isLoading}
        className="min-h-0 overflow-y-auto overscroll-contain px-4"
      >
        {told.length > 0 && <TroubleList troubles={told} />}
        <Part>
          <WithEdits isNeeded={isEditGroup(workspace)}>
            <ToolList fileItem={selectedFile} tools={tools} />
          </WithEdits>
        </Part>
      </div>
    </section>
  );
}

/** What changes a photo needs its edits. What is known of it does not. */
function WithEdits({
  isNeeded,
  children,
}: {
  isNeeded: boolean;
  children: ReactNode;
}) {
  return isNeeded ? <Needing of="edits">{children}</Needing> : children;
}
