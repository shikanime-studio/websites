import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import {
  CheckCheck,
  FolderPlus,
  Replace,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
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
import { ChosenResult } from "../photos/ChosenResult";
import { ProjectOfChosen } from "../projects/ProjectOfChosen";
import { RemovePhotos } from "../projects/RemovePhotos";
import { RateControls } from "../ratings/RateControls";

/**
 * What can be done with the ticked photos. Without any, it is not there. On a
 * phone its nine buttons share one row, so they shrink with a narrow screen.
 */
export function ChosenActions() {
  const t = useWords();
  const count = useAtomValue(tickedFilesAtom).length;
  const choose = useAtomSet(chooseAtom);
  if (count === 0) return null;
  return (
    <div
      role="group"
      aria-label={t("chosen")}
      className="bg-surface border-border flex shrink-0 items-center border-t px-2 py-1 max-md:pointer-coarse:[--size-element-sm:min(40px,calc((100vw-3rem)/9))] md:gap-3"
    >
      <StudioIconButton
        icon={<X aria-hidden className="h-4 w-4" />}
        label={t("chosen.clear")}
        onClick={() => choose("none")}
        size="sm"
        variant="ghost"
      />
      <div className="min-w-6 shrink-0 text-center">
        <span className="max-md:sr-only">
          <Text>{t("chosen.count", { count })}</Text>
        </span>
        <span aria-hidden className="tabular-nums md:hidden">
          {count}
        </span>
      </div>
      <RateControls />
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <div className="min-w-0 max-md:sr-only">
          <ChosenResult />
        </div>
        <MoreForChosen />
      </div>
    </div>
  );
}

/** What is seldom done, or can't be undone. */
function MoreForChosen() {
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
    </>
  );
}
