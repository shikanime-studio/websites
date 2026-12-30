import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { sendBackAtom, sentAtom } from "../../lib/drive/shared-atoms";
import { ExportingStatus } from "./ExportingStatus";

/** When the photos went back, and what has changed since. */
export function SendStatus({ names }: { names: string }) {
  const t = useWords();
  const why = useWhy();
  const language = useLanguage();
  const result = useAtomValue(sendBackAtom);
  const sent = useAtomValue(sentAtom);
  if (result.waiting) return <ExportingStatus />;
  if (AsyncResult.isFailure(result)) {
    const isDenied = Predicate.isTagged(Cause.squash(result.cause), "Denied");
    return (
      <Text>
        {isDenied ? t("export.sendDenied", { names }) : why(result.cause)}
      </Text>
    );
  }
  const failed = AsyncResult.getOrElse(result, () => null)?.failed ?? 0;
  const when =
    sent &&
    new Intl.DateTimeFormat(formattingTag[language], {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(sent.at);
  return (
    <div className="flex flex-col">
      {when && <Text>{t("export.sentAt", { when })}</Text>}
      {sent && sent.changed.length > 0 && (
        <Text>
          {t("export.sentChanged", {
            count: sent.changed.length,
            name: sent.changed[0]!,
          })}
        </Text>
      )}
      {failed > 0 && <Text>{t("export.notSaved", { count: failed })}</Text>}
    </div>
  );
}
