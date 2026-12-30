import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";
import { useWords } from "../../i18n/messages";
import { editedKeysAtom } from "../../lib/library/edited-atoms";
import { hiddenCountAtom, shownFilesAtom } from "../../lib/library/shown-atoms";
import { editsSavedAtom } from "../../lib/ui-atoms";
import { ChooseMenu } from "./ChooseMenu";
import { FilterMenu } from "./FilterMenu";
import { OrderMenu } from "./OrderMenu";

/** Over all photos: which are shown, in which order, and which are chosen. */
export function LibraryBar() {
  const t = useWords();
  const count = useAtomValue(shownFilesAtom).length;
  const hidden = useAtomValue(hiddenCountAtom);
  const lookForEdits = useAtomSet(editedKeysAtom);
  const saves = useAtomValue(editsSavedAtom);
  // Photos may have got edits since someone was here, and the last edit is saved
  // a moment after they came.
  useEffect(() => lookForEdits("again"), [lookForEdits, saves]);
  if (count + hidden === 0) return null;

  return (
    <div
      role="group"
      aria-label={t("library.bar")}
      className="bg-surface border-border flex shrink-0 items-center gap-1 border-b px-2 py-1"
    >
      <FilterMenu />
      <OrderMenu />
      <ChooseMenu />
      <div role="status" className="ml-auto min-w-0 truncate pr-1">
        <Text type="supporting">
          {hidden > 0
            ? t("library.countOf", { count, of: count + hidden })
            : t("photos.count", { count })}
        </Text>
      </div>
    </div>
  );
}
