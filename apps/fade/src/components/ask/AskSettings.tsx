import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { keptAtom } from "../../lib/ask/own-key";
import { AddKey } from "./AddKey";
import { KeptKey } from "./KeptKey";
import { SignIn } from "./SignIn";

/** What answers when an edit is asked for in words. */
export function AskSettings() {
  const t = useWords();
  const kept = useAtomValue(keptAtom);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-secondary text-xs opacity-80">{t("ask.why")}</p>
      {kept ? (
        <KeptKey kept={kept} />
      ) : (
        <>
          <SignIn />
          <Text type="label">{t("ask.orKey")}</Text>
          <AddKey />
        </>
      )}
    </div>
  );
}
