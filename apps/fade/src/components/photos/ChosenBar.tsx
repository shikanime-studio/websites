import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { CheckCheck, CircleCheck, Undo2 } from "lucide-react";
import { useEffect } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import {
  isChangingAllAtom,
  lastSharedChangeAtom,
  sharedResultAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { chooseAtom, isChoosingAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom, isEditingTogetherAtom } from "../../lib/ui-atoms";
import { RateControls } from "../ratings/RateControls";

/**
 * How many photos are chosen, and whether edits go to all of them. Among all
 * photos it is also where choosing starts, for who has no keys to hold.
 */
export function ChosenBar({ isBrowsing }: { isBrowsing: boolean }) {
  const t = useWords();
  const { files } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const [isChoosing, setIsChoosing] = useAtom(isChoosingAtom);
  const hasSeveral = chosen.size > 1;
  if (files.length === 0) return null;
  if (!hasSeveral && !isChoosing && !isBrowsing) return null;

  return (
    <div
      role="group"
      aria-label={t("chosen")}
      className="bg-surface border-border flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t px-3 py-1"
    >
      {hasSeveral || isChoosing ? (
        <Choice count={Math.max(1, chosen.size)} hasSeveral={hasSeveral} />
      ) : (
        <>
          <RateControls />
          <div className="ml-auto">
            <StudioIconButton
              icon={<CircleCheck aria-hidden className="h-4 w-4" />}
              isDisabled={files.length < 2}
              label={t("chosen.start")}
              onClick={() => setIsChoosing(true)}
              size="sm"
              variant="secondary"
            />
          </div>
        </>
      )}
    </div>
  );
}

function Choice({ count, hasSeveral }: { count: number; hasSeveral: boolean }) {
  const t = useWords();
  const choose = useAtomSet(chooseAtom);
  const [isTogether, setIsTogether] = useAtom(isEditingTogetherAtom);
  const undo = useAtomSet(undoAllAtom);
  const canUndo = useAtomValue(lastSharedChangeAtom) !== null;
  const isChanging = useAtomValue(isChangingAllAtom);
  const [result, setResult] = useAtom(sharedResultAtom);
  // It says nothing of the photos that are chosen next.
  useEffect(() => () => setResult(null), [setResult]);

  return (
    <>
      <div className="flex min-w-0 flex-col">
        <Text>{t("chosen.count", { count })}</Text>
        <div role="status" aria-label={t("chosen.result")}>
          {isChanging ? (
            <Text type="supporting">{t("chosen.changing")}</Text>
          ) : (
            result && (
              <Text type="supporting">
                {t(`chosen.${result.kind}`, {
                  count: result.count,
                  of: result.of,
                })}
              </Text>
            )
          )}
        </div>
      </div>
      {/* First what is chosen, and then what is done with it. */}
      <div className="flex items-center gap-1 max-md:ml-auto">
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
          label={t("chosen.undoAll")}
          onClick={() => undo()}
          size="sm"
          variant="ghost"
        />
        <Button
          label={t("fade.done")}
          onClick={() => choose("none")}
          size="sm"
          variant="secondary"
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:ml-auto">
        <RateControls />
        <Switch
          label={t("chosen.together")}
          isDisabled={!hasSeveral}
          value={isTogether}
          onChange={setIsTogether}
        />
      </div>
    </>
  );
}
