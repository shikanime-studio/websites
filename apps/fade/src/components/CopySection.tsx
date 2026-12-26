import type { PasteOptions } from "../lib/copied";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ClipboardCopy } from "lucide-react";
import { useIsPhone } from "../hooks/useIsPhone";
import { useKeydown } from "../hooks/useKeydown";
import {
  copiedEditsAtom,
  pasteAtom,
  pasteOptionsAtom,
  pasteTargetsAtom,
} from "../lib/copied-atoms";
import { activeEditsAtom } from "../lib/edits-atoms";
import { CollapsibleSection } from "./CollapsibleSection";

const Labels: Readonly<Record<keyof PasteOptions, string>> = {
  overlays: "Paste masked overlays",
  crop: "Paste the crop",
  healing: "Paste healed spots",
};

const photos = (count: number) => `${count} ${count === 1 ? "photo" : "photos"}`;

/** Takes the edits of the photo on screen to others. */
export function CopySection() {
  const active = useAtomValue(activeEditsAtom);
  const isPhone = useIsPhone();
  const [copied, copy] = useAtom(copiedEditsAtom);
  const [options, setOptions] = useAtom(pasteOptionsAtom);
  const targets = useAtomValue(pasteTargetsAtom);
  const paste = useAtomSet(pasteAtom);
  const pasting = useAtomValue(pasteAtom);
  const canPaste = copied !== null && targets.length > 0 && !pasting.waiting;

  useKeydown((event) => {
    const isCommand = (event.ctrlKey || event.metaKey) && event.shiftKey;
    const key = event.key.toLowerCase();
    if (!isCommand || event.defaultPrevented || event.repeat) return;
    if (key !== "c" && key !== "v") return;
    event.preventDefault();
    if (key === "c") copy();
    else if (canPaste) paste();
  });

  if (!active) return null;
  return (
    <CollapsibleSection
      title="Copy to other photos"
      id="sidebarSectionCollapsedCopy"
      icon={ClipboardCopy}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2">
          <Button
            label="Copy"
            aria-label="Copy edits"
            size="sm"
            variant="secondary"
            onClick={() => copy()}
          />
          <Button
            label={targets.length > 1 ? `Paste on ${targets.length}` : "Paste"}
            aria-label={`Paste edits on ${photos(targets.length)}`}
            size="sm"
            variant="secondary"
            isDisabled={!canPaste}
            onClick={() => paste()}
          />
        </div>
        {Object.entries(Labels).map(([key, label]) => (
          <Switch
            key={key}
            label={label}
            value={options[key as keyof PasteOptions]}
            onChange={(value) => setOptions({ ...options, [key]: value })}
          />
        ))}
        {!isPhone && (
          <Text type="supporting">
            Hold Ctrl, Command or Shift in the filmstrip to choose several
            photos.
          </Text>
        )}
        <div role="status" aria-label="Paste result">
          {!pasting.waiting &&
            AsyncResult.match(pasting, {
              onInitial: () => null,
              onFailure: () => (
                <Text type="supporting">The edits could not be pasted.</Text>
              ),
              onSuccess: ({ value: { pasted, failed } }) => (
                <Text type="supporting">
                  {`Pasted on ${photos(pasted)}`}
                  {failed > 0 && `. ${photos(failed)} could not be changed`}
                </Text>
              ),
            })}
        </div>
      </div>
    </CollapsibleSection>
  );
}
