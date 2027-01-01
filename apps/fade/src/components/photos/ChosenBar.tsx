import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { CheckCheck, Undo2, X } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import {
  isChangingAllAtom,
  lastSharedChangeAtom,
  sharedResultAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { chooseAtom, isChoosingAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { RateControls } from "../ratings/RateControls";
import { ChosenResult } from "./ChosenResult";

/** How many photos are chosen, which all get what is edited then. */
export function ChosenBar() {
  const t = useWords();
  const { files } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const isChoosing = useAtomValue(isChoosingAtom);
  const hasSeveral = chosen.size > 1;
  if (files.length === 0) return null;
  if (!hasSeveral && !isChoosing) return null;

  return (
    <div
      role="group"
      aria-label={t("chosen")}
      // One row of one height, whatever it says, and it scrolls where it is wide.
      className="bg-surface border-border scrollbar-thin absolute inset-x-0 top-0 z-20 flex h-12 items-center gap-4 overflow-x-auto overflow-y-hidden border-b px-3"
    >
      <Choice count={Math.max(1, chosen.size)} hasSeveral={hasSeveral} />
    </div>
  );
}

function Choice({ count, hasSeveral }: { count: number; hasSeveral: boolean }) {
  const t = useWords();
  const choose = useAtomSet(chooseAtom);
  const [{ waiting: isUndoing }, undo] = useAtom(undoAllAtom);
  const canUndo = useAtomValue(lastSharedChangeAtom) !== null;
  const isChanging = useAtomValue(isChangingAllAtom);
  const result = useAtomValue(sharedResultAtom);

  return (
    <>
      <div className="flex shrink-0 items-center gap-1">
        <StudioIconButton
          icon={<X className="h-4 w-4" />}
          label={t("chosen.clear")}
          onClick={() => choose("none")}
          size="sm"
          variant="ghost"
        />
        <div className="flex flex-col whitespace-nowrap">
          <Text>{t("chosen.count", { count })}</Text>
          {hasSeveral && !isChanging && !result && (
            <Text type="supporting">{t("chosen.forAll")}</Text>
          )}
          <ChosenResult />
        </div>
      </div>
      {/* First what is chosen, and then what is done with it. */}
      <div className="flex shrink-0 items-center gap-1 max-md:ml-auto">
        <StudioIconButton
          icon={<CheckCheck className="h-4 w-4" />}
          label={t("chosen.all")}
          onClick={() => choose("all")}
          size="sm"
          variant="ghost"
        />
        <StudioIconButton
          icon={<Undo2 className="h-4 w-4" />}
          isDisabled={!canUndo || isChanging}
          isLoading={isUndoing}
          label={t("chosen.undoAll")}
          onClick={() => undo()}
          size="sm"
          variant="ghost"
        />
      </div>
      <div className="shrink-0 md:ml-auto">
        <RateControls />
      </div>
    </>
  );
}
