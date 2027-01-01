import type { OwnAction } from "../../lib/actions/own-actions";
import type { FileItem } from "../../lib/photos/fs";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { CheckCheck, FolderPlus, Replace, Trash2 } from "lucide-react";
import { useState } from "react";
import { useActionMenu } from "../../hooks/actions/useActionMenu";
import { useLikeOneMenu } from "../../hooks/edits/useLikeOneMenu";
import { useProjectOfChosen } from "../../hooks/projects/useProjectOfChosen";
import { useStartScene } from "../../hooks/scenes/useStartScene";
import { useWords } from "../../i18n/messages";
import { planActionAtom } from "../../lib/actions/run-action";
import { isChangingAllAtom } from "../../lib/edits/together-atoms";
import { menuOf } from "../../lib/menu";
import {
  chooseAtom,
  chooseOthersAtom,
  tickedFilesAtom,
} from "../../lib/photos/chosen-atoms";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { matchAtom } from "../../lib/shoot/match-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { ActionPreview } from "../actions/ActionPreview";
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

/** What the photos become. */
function useDoing(files: readonly FileItem[]) {
  const t = useWords();
  const project = useProjectOfChosen(files);
  return [
    {
      ...{
        label: t("project.newOf", { count: files.length }),
        icon: FolderPlus,
      },
      isDisabled: project.isMaking,
      run: project.make,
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
  const [asking, setAsking] = useState<"nothing" | "remove">("nothing");
  const stop = () => setAsking("nothing");
  const [started, setStarted] = useState<OwnAction | null>(null);
  const plan = useAtomSet(planActionAtom);
  const actions = useActionMenu(files, (action) => {
    plan({ action, files });
    setStarted(action);
  });
  const editing = useLikeOneMenu();
  const isMatching = useAtomValue(matchAtom).waiting;
  const isBusy = useAtomValue(isChangingAllAtom) || isMatching;
  const choosing = useChoosing();
  const startScene = useStartScene();
  const doing = useDoing(files);
  const removing = useRemoving(files.length, () => setAsking("remove"));
  return (
    <>
      <MoreMenu
        label={t("chosen.more")}
        size="sm"
        placement="above"
        alignment="end"
        {...(isBusy && { icon: <Spinner size="sm" /> })}
        items={[
          ...menuOf(editing),
          Divider,
          ...menuOf([...choosing, startScene]),
          Divider,
          ...menuOf(doing),
          Divider,
          ...(actions.length > 0 ? [...menuOf(actions), Divider] : []),
          ...menuOf([removing]),
        ]}
      />
      <RemovePhotos files={files} isOpen={asking === "remove"} onClose={stop} />
      <ActionPreview action={started} onClose={() => setStarted(null)} />
    </>
  );
}
