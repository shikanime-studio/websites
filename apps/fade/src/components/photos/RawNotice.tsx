import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { isRawShownAtom } from "../../lib/edits/edits-atoms";

/** Says so while the photo is shown without its edits, and brings them back. */
export function RawNotice() {
  const t = useWords();
  const [isShown, show] = useAtom(isRawShownAtom);
  return (
    <div role="status" className="absolute top-2 left-1/2 -translate-x-1/2">
      {isShown && (
        <div className="bg-surface border-border flex items-center gap-2 border py-1 pr-1 pl-3 whitespace-nowrap">
          <Text type="label">{t("step.raw")}</Text>
          <Button
            label={t("step.edits")}
            size="sm"
            variant="secondary"
            onClick={() => show(false)}
          />
        </div>
      )}
    </div>
  );
}
