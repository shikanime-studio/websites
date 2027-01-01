import type { OwnAction } from "../../lib/actions/own-actions";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { CheckCheck, FolderPlus, Replace, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useActionMenu } from "../../hooks/actions/useActionMenu";
import { useStartScene } from "../../hooks/scenes/useStartScene";
import { useWords } from "../../i18n/messages";
import { planActionAtom } from "../../lib/actions/run-action";
import {
  isChangingAllAtom,
  lastSharedChangeAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { menuOf } from "../../lib/menu";
import {
  chooseAtom,
  chooseOthersAtom,
  tickedFilesAtom,
} from "../../lib/photos/chosen-atoms";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { ActionPreview } from "../actions/ActionPreview";
import { ProjectOfChosen } from "../projects/ProjectOfChosen";
import { RemovePhotos } from "../projects/RemovePhotos";

const Divider = { type: "divider" } as const;

/** Choosing others than now. */
function useChoosing() {
  const t = useWords();
  const choose = useAtomSet(chooseAtom);
  const chooseOthers = useAtomSet(chooseOthersAtom);
  return [
    {
      ...{ label: t("chosen.all"), icon: CheckCheck },
      run: () => choose("all"),
    },
    {
      ...{ label: t("choose.others"), icon: Replace },
      run: () => chooseOthers(),
    },
  ];
}

/** What is done with the photos, and taking back what was. */
function useDoing(count: number, onProject: () => void) {
  const t = useWords();
  const undo = useAtomSet(undoAllAtom);
  const canUndo = useAtomValue(lastSharedChangeAtom) !== null;
  const isChanging = useAtomValue(isChangingAllAtom);
  return [
    {
      ...{ label: t("project.newOf", { count }), icon: FolderPlus },
      run: onProject,
    },
    {
      ...{ label: t("chosen.undoAll"), icon: Undo2 },
      isDisabled: !canUndo || isChanging,
      run: () => undo(),
    },
  ];
}

/** A file in a folder of the user is never Fade's to delete. */
function useRemoving(count: number, onRemove: () => void) {
  const t = useWords();
  const project = useAtomValue(openedProjectAtom);
  const isOwn = useAtomValue(openPlaceAtom)?.isOwn ?? false;
  const ofProject = count === 1 ? "remove.one" : "remove.many";
  return {
    label: project ? t(ofProject, { count }) : t("remove.copy"),
    ...{ icon: Trash2, isDisabled: !project && !isOwn },
    run: onRemove,
  };
}

/** What is seldom done, or can't be undone. */
export function MoreForChosen() {
  const t = useWords();
  const files = useAtomValue(tickedFilesAtom);
  const [asking, setAsking] = useState<"nothing" | "project" | "remove">(
    "nothing",
  );
  const stop = () => setAsking("nothing");
  const [started, setStarted] = useState<OwnAction | null>(null);
  const plan = useAtomSet(planActionAtom);
  const actions = useActionMenu(files, (action) => {
    plan({ action, files });
    setStarted(action);
  });
  const choosing = useChoosing();
  const startScene = useStartScene();
  const doing = useDoing(files.length, () => setAsking("project"));
  const removing = useRemoving(files.length, () => setAsking("remove"));
  return (
    <>
      <MoreMenu
        label={t("chosen.more")}
        size="sm"
        placement="above"
        alignment="end"
        items={[
          ...menuOf([...choosing, startScene]),
          Divider,
          ...menuOf(doing),
          Divider,
          ...(actions.length > 0 ? [...menuOf(actions), Divider] : []),
          ...menuOf([removing]),
        ]}
      />
      <ProjectOfChosen
        files={files}
        isOpen={asking === "project"}
        onClose={stop}
      />
      <RemovePhotos files={files} isOpen={asking === "remove"} onClose={stop} />
      <ActionPreview action={started} onClose={() => setStarted(null)} />
    </>
  );
}
