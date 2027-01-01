import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { OwnKey } from "@shikanime-studio/harness";
import { useWords } from "../../i18n/messages";
import { answerLookAtom, wantsToLookAtom } from "../../lib/ask/looking";

/** Asks whether the photos may go to the provider, while it waits for that. */
export function AskToLook() {
  const t = useWords();
  const provider = useAtomValue(wantsToLookAtom);
  const answer = useAtomSet(answerLookAtom);
  if (provider === null) return null;
  const title = t("ask.look", { company: OwnKey.providers[provider].company });
  return (
    <div
      aria-label={title}
      className="border-border flex flex-col gap-2 border p-3"
      role="group"
    >
      <Text type="label">{title}</Text>
      <Text type="supporting">{t("ask.look.why")}</Text>
      <div className="flex flex-wrap gap-2">
        <Button
          label={t("ask.look.yes")}
          onClick={() => answer("yes")}
          size="sm"
          variant="primary"
        />
        <Button
          label={t("ask.look.no")}
          onClick={() => answer("no")}
          size="sm"
          variant="secondary"
        />
      </div>
    </div>
  );
}
