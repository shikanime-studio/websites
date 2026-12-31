import type { OwnAction } from "../../lib/actions/own-actions";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { CheckCheck, FolderPlus, Replace, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useActionMenu } from "../../hooks/actions/useActionMenu";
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

/** What is seldom done, or can't be undone. */
export function MoreForChosen() {
  const t = useWords();
  const files = useAtomValue(tickedFilesAtom);
  const choose = useAtomSet(chooseAtom);
  const chooseOthers = useAtomSet(chooseOthersAtom);
  const undo = useAtomSet(undoAllAtom);
  const canUndo = useAtomValue(lastSharedChangeAtom) !== null;
  const isChanging = useAtomValue(isChangingAllAtom);
  const project = useAtomValue(openedProjectAtom);
  const isOwn = useAtomValue(openPlaceAtom)?.isOwn ?? false;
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
  const count = files.length;
  const removeLabel = () => {
    if (!project) return t("remove.copy");
    return t(count === 1 ? "remove.one" : "remove.many", { count });
  };
  return (
    <>
      <MoreMenu
        label={t("chosen.more")}
        size="sm"
        placement="above"
        alignment="end"
        items={[
          ...menuOf([
            {
              ...{ label: t("chosen.all"), icon: CheckCheck },
              run: () => choose("all"),
            },
            {
              ...{ label: t("choose.others"), icon: Replace },
              run: () => chooseOthers(),
            },
          ]),
          { type: "divider" },
          ...menuOf([
            {
              ...{ label: t("project.newOf", { count }), icon: FolderPlus },
              run: () => setAsking("project"),
            },
            {
              ...{ label: t("chosen.undoAll"), icon: Undo2 },
              isDisabled: !canUndo || isChanging,
              run: () => undo(),
            },
          ]),
          { type: "divider" },
          ...(actions.length > 0
            ? [...menuOf(actions), { type: "divider" } as const]
            : []),
          ...menuOf([
            {
              label: removeLabel(),
              // A file in a folder of the user is never Fade's to delete.
              ...{ icon: Trash2, isDisabled: !project && !isOwn },
              run: () => setAsking("remove"),
            },
          ]),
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
