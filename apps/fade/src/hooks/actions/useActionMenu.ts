import type { OwnAction } from "../../lib/actions/own-actions";
import type { MenuAction } from "../../lib/menu";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { actionsOnAtom } from "../../lib/actions/own-actions";
import { isChangingAllAtom } from "../../lib/edits/together-atoms";
import { toolIcon } from "../../lib/icons";
import { isPhoto } from "../../lib/photos/chosen-atoms";

/** What to start on these photos. One that needs more of them says so. */
export function useActionMenu(
  files: readonly FileItem[],
  onStart: (action: OwnAction) => void,
): readonly MenuAction[] {
  const t = useWords();
  const actions = useAtomValue(actionsOnAtom);
  const isChanging = useAtomValue(isChangingAllAtom);
  const count = files.filter(isPhoto).length;
  return actions.map((action): MenuAction => {
    const { label: name, fewest = 1 } = action.declaration;
    const hasEnough = count >= fewest;
    return {
      label: hasEnough ? name : t("actions.needs", { name, count: fewest }),
      icon: toolIcon("actions"),
      isDisabled: !hasEnough || isChanging,
      run: () => onStart(action),
    };
  });
}
