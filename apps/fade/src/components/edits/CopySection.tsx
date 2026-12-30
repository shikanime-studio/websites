import type { PasteOptions } from "../../lib/edits/copied";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
  pasteOptionsAtom,
  pasteTargetsAtom,
} from "../../lib/edits/copied-atoms";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { CollapsibleSection } from "../controls/CollapsibleSection";

const Options = [
  "overlays",
  "crop",
  "healing",
  "reshaping",
] as const satisfies ReadonlyArray<keyof PasteOptions>;

/** Takes the edits of the photo on screen to others. */
export function CopySection() {
  const t = useWords();
  const why = useWhy();
  const active = useAtomValue(activeEditsAtom);
  const isPhone = useIsPhone();
  const copy = useAtomSet(copiedEditsAtom);
  const [options, setOptions] = useAtom(pasteOptionsAtom);
  const targets = useAtomValue(pasteTargetsAtom);
  const paste = useAtomSet(pasteAtom);
  const pasting = useAtomValue(pasteAtom);
  const canPaste = useAtomValue(canPasteAtom);

  if (!active) return null;
  return (
    <CollapsibleSection
      title={t("copy.title")}
      id="sidebarSectionCollapsedCopy"
      icon={toolIcon("copy")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <div className="grid grid-cols-2 gap-2">
          <Button
            label={t("copy.short")}
            aria-label={t("copy")}
            size="sm"
            variant="secondary"
            onClick={() => copy()}
          />
          <Button
            label={
              targets.length > 1
                ? t("copy.pasteOn", { count: targets.length })
                : t("copy.paste")
            }
            aria-label={t("copy.pasteOnPhotos", { count: targets.length })}
            size="sm"
            variant="secondary"
            isDisabled={!canPaste}
            onClick={() => paste()}
          />
        </div>
        {Options.map((key) => (
          <Switch
            key={key}
            label={t(`copy.${key}`)}
            value={options[key]}
            onChange={(value) => setOptions({ ...options, [key]: value })}
          />
        ))}
        <Text type="supporting">
          {t(isPhone ? "copy.severalByTouch" : "copy.several")}
        </Text>
        <div role="status" aria-label={t("copy.result")}>
          {!pasting.waiting &&
            AsyncResult.match(pasting, {
              onInitial: () => null,
              onFailure: ({ cause }) => (
                <Text type="supporting">{why(cause, t("copy.failed"))}</Text>
              ),
              onSuccess: ({ value: { pasted, failed } }) => (
                <Text type="supporting">
                  {failed > 0
                    ? t("copy.doneSome", { count: pasted, failed })
                    : t("copy.done", { count: pasted })}
                </Text>
              ),
            })}
        </div>
      </div>
    </CollapsibleSection>
  );
}
