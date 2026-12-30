import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioSettingsRows } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { keptAtom } from "../../lib/ask/own-key";
import { AddKey } from "./AddKey";
import { KeptKey } from "./KeptKey";
import { SignIn } from "./SignIn";

/** What answers when an edit is asked for in words. */
export function AskSettings() {
  const t = useWords();
  const kept = useAtomValue(keptAtom);
  if (kept) {
    return (
      <StudioSettingsRows>
        <KeptKey kept={kept} />
      </StudioSettingsRows>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <StudioSettingsRows>
        <SignIn />
      </StudioSettingsRows>
      <Text type="label">{t("ask.orKey")}</Text>
      <AddKey />
    </div>
  );
}
