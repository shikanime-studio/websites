import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { sendBackAtom, sendingAtom } from "../../lib/drive/shared-atoms";
import {
  exportOptionsAtom,
  exportProgressAtom,
} from "../../lib/export/export-atoms";
import { SendStatus } from "./SendStatus";

/** Sends the photos to the people of the shared project that they are from. */
export function SendBack({
  describedBy,
  isReady,
}: {
  describedBy: string | undefined;
  isReady: boolean;
}) {
  const t = useWords();
  const options = useAtomValue(exportOptionsAtom);
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const { items, names, isLookingOnly } = useAtomValue(sendingAtom);
  const [result, send] = useAtom(sendBackAtom);
  const list = new Intl.ListFormat(formattingTag[useLanguage()]).format(names);
  const why = useId();
  return (
    <div className="flex flex-col gap-2">
      <Button
        aria-describedby={[describedBy, why].filter(Boolean).join(" ")}
        variant="primary"
        label={
          items.length > 1
            ? t("export.sendMany", { count: items.length })
            : t("export.send")
        }
        isLoading={result.waiting}
        isDisabled={
          !isReady ||
          isLookingOnly ||
          items.length === 0 ||
          (isBusy && !result.waiting)
        }
        onClick={() => send(options)}
      />
      <p id={why} className="text-secondary m-0 text-xs">
        {items.length === 0
          ? t("export.sendNone")
          : t(isLookingOnly ? "export.sendLooking" : "export.sendTo", {
              names: list,
            })}
      </p>
      <div role="status" aria-label={t("export.sendResult")}>
        <SendStatus names={list} />
      </div>
    </div>
  );
}
