import type { LucideIcon } from "lucide-react";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { WarningIcon } from "@shikanime-studio/design";
import { WandSparkles } from "lucide-react";
import { useId } from "react";
import { useAskBar } from "../../hooks/ask/useAskBar";
import { useGallery } from "../../hooks/photos/useGallery";
import { useTroublesIn } from "../../hooks/troubles/useTroublesIn";
import { GroupTabAttribute } from "../../hooks/workspace/useToolDrag";
import { useTools } from "../../hooks/workspace/useTools";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { WorkspaceIcons } from "../../lib/icons";
import { inOneText } from "../../lib/troubles/troubles";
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
  const ask = useAskBar();
  const holdFrameTool = useAtomSet(frameToolAtom);
  const taken = useAtomValue(shownToolAtom);
  const tools = useTools();

  const select = (next: Workspace) => {
    const isOpen = next === workspace;
    ask.close();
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
      {ForPhotos.map((id) => (
        <EditTab
          key={id}
          icon={WorkspaceIcons[id]}
          id={id}
          isDisabled={!selectedFile}
          isOpen={id === workspace}
          label={t(`workspace.${id}`)}
          onPress={() => select(id)}
        />
      ))}
      <AskTab />
    </nav>
  );
}

/** The chat about the photo, in the place of the tools. */
function AskTab() {
  const t = useWords();
  const { isOpen, open, close } = useAskBar();
  const hasEdits = !useAtomValue(isLoadingEditsAtom);
  return (
    <EditTab
      icon={WandSparkles}
      id="ask"
      isDisabled={!hasEdits}
      isOpen={isOpen}
      label={t("panel.ask")}
      onPress={isOpen ? close : open}
    />
  );
}

/** A warning sign takes the place of its icon while something is wrong there. */
function EditTab({
  icon: Icon,
  id,
  isDisabled,
  isOpen,
  label,
  onPress,
}: {
  icon: LucideIcon;
  id: string;
  isDisabled: boolean;
  isOpen: boolean;
  label: string;
  onPress: () => void;
}) {
  const troubles = useTroublesIn()(id);
  const troubleId = useId();
  const isWrong = troubles.length > 0;
  return (
    <button
      {...{ [GroupTabAttribute]: id }}
      aria-describedby={isWrong ? troubleId : undefined}
      aria-expanded={isOpen}
      aria-label={label}
      className="text-secondary aria-expanded:text-primary flex h-10 min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 font-mono text-xs uppercase -outline-offset-2 select-none focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 aria-expanded:shadow-[inset_0_2px_0_var(--color-accent)]"
      disabled={isDisabled}
      onClick={onPress}
      type="button"
    >
      {isWrong ? (
        <WarningIcon />
      ) : (
        <Icon aria-hidden className="h-4 w-4 shrink-0 max-[349.98px]:hidden" />
      )}
      <span className="truncate">{label}</span>
      {isWrong && (
        <span hidden id={troubleId}>
          {inOneText(troubles)}
        </span>
      )}
    </button>
  );
}
