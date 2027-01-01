import type { Answering } from "./WithModel";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Interrupt } from "effect/reactivity/Atom";
import { useState } from "react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { askAtom, shownAskAtom } from "../../lib/ask/ask-atoms";
import { AskForm } from "./AskForm";
import { AskResult } from "./AskResult";

export function AskField({ about, whyNot, isRemote }: Answering) {
  const t = useWords();
  const language = useLanguage();
  // On the next visit it may be there already, and must not take the keys.
  const isPhone = useIsPhone();
  const [isAskedFor] = useState(
    () => isPhone || document.activeElement !== document.body,
  );
  const ask = useAtomSet(askAtom);
  const asked = useAtomValue(shownAskAtom);

  return (
    <>
      <AskForm
        canAsk={whyNot === undefined}
        example={t("ask.example")}
        hasAutoFocus={isAskedFor}
        isRemote={isRemote}
        isWorking={asked._tag === "Working"}
        label={t("ask")}
        onAsk={(text) => ask({ text, language })}
        onStop={() => ask(Interrupt)}
      />
      {asked._tag === "None" ? (
        <Text type="supporting">{whyNot ?? about}</Text>
      ) : (
        <AskResult asked={asked} />
      )}
    </>
  );
}
