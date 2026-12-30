import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { nodeOf } from "../../lib/edits/edit-graph";
import { shownUpToAtom, stackAtom } from "../../lib/edits/edits-atoms";

/** Says that the photo is shown with only some edits, and brings all back. */
export function PartialEditsNotice() {
  const t = useWords();
  const words = useEditWords();
  const [last, show] = useAtom(shownUpToAtom);
  const node = nodeOf(useAtomValue(stackAtom), last ?? "");
  return (
    <div role="status" className="absolute top-2 left-1/2 -translate-x-1/2">
      {last !== null && (
        <div className="bg-surface border-border flex items-center gap-2 border py-1 pr-1 pl-3 whitespace-nowrap">
          <Text type="label" className="max-w-[40vw] truncate">
            {node && "name" in node
              ? t("step.upTo", { name: words.step(node.name) })
              : t("step.raw")}
          </Text>
          <Button
            label={t("step.edits")}
            size="sm"
            variant="secondary"
            onClick={() => show(null)}
          />
        </div>
      )}
    </div>
  );
}
