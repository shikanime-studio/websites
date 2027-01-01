import type { PasteOptions } from "../../lib/edits/copied";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { actionOfResult } from "@shikanime-studio/foundation/task";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Reset } from "effect/reactivity/Atom";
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
  const active = useAtomValue(activeEditsAtom);
  const [options, setOptions] = useAtom(pasteOptionsAtom);
  if (!active) return null;
  return (
    <CollapsibleSection
      title={t("copy.title")}
      id="sidebarSectionCollapsedCopy"
      icon={toolIcon("copy")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <CopyKeys />
        {Options.map((key) => (
          <Switch
            key={key}
            label={t(`copy.${key}`)}
            value={options[key]}
            onChange={(value) => setOptions({ ...options, [key]: value })}
          />
        ))}
        <div role="status" aria-label={t("copy.result")}>
          <PasteResult />
        </div>
      </div>
    </CollapsibleSection>
  );
}

function CopyKeys() {
  const t = useWords();
  const copy = useAtomSet(copiedEditsAtom);
  const [pasting, paste] = useAtom(pasteAtom);
  const canPaste = useAtomValue(canPasteAtom);
  const count = useAtomValue(pasteTargetsAtom).length;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        label={t("copy.short")}
        aria-label={t("copy")}
        size="sm"
        variant="secondary"
        onClick={() => {
          copy();
          // What is said of the last paste is not about these.
          paste(Reset);
        }}
      />
      <StudioActionButton
        state={actionOfResult(pasting)}
        label={count > 1 ? t("copy.pasteOn", { count }) : t("copy.paste")}
        aria-label={t("copy.pasteOnPhotos", { count })}
        size="sm"
        variant="secondary"
        isDisabled={!canPaste}
        onClick={() => paste()}
      />
    </div>
  );
}

function PasteResult() {
  const t = useWords();
  const why = useWhy();
  const pasting = useAtomValue(pasteAtom);
  const copied = useAtomValue(copiedEditsAtom);
  if (pasting.waiting) return null;
  return AsyncResult.match(pasting, {
    onInitial: () =>
      copied && <Text type="supporting">{t("copy.copied")}</Text>,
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
  });
}
