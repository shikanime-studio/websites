import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Interrupt } from "effect/reactivity/Atom";
import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { askAtom, shownAskAtom } from "../../lib/ask/ask-atoms";
import { AskResult } from "./AskResult";

interface AskFieldProps {
  /** Who answers, and what they are sent. */
  about?: string;
  /** Why nothing can be asked here, if that is so. */
  whyNot?: string;
}

export function AskField({ about, whyNot }: AskFieldProps) {
  const t = useWords();
  const language = useLanguage();
  const [text, setText] = useState("");
  // On the next visit it may be there already, and must not take the keys.
  const isPhone = useIsPhone();
  const [isAskedFor] = useState(
    () => isPhone || document.activeElement !== document.body,
  );
  const ask = useAtomSet(askAtom);
  const asked = useAtomValue(shownAskAtom);
  const isWorking = asked._tag === "Working";
  const canAsk = whyNot === undefined;
  const wanted = text.trim();

  return (
    <>
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canAsk || isWorking || wanted === "") return;
          ask({ text: wanted, language });
          setText("");
        }}
      >
        <div className="min-w-0 flex-1">
          <TextInput
            hasAutoFocus={isAskedFor}
            isDisabled={!canAsk}
            isLabelHidden
            label={t("ask")}
            onChange={setText}
            placeholder={t("ask.example")}
            size="sm"
            value={text}
            width="100%"
          />
        </div>
        {isWorking ? (
          <StudioIconButton
            key="stop"
            icon={<Square aria-hidden className="h-4 w-4" />}
            label={t("ask.stop")}
            onClick={() => ask(Interrupt)}
            size="sm"
            variant="secondary"
          />
        ) : (
          <StudioIconButton
            key="send"
            icon={<ArrowUp aria-hidden className="h-4.5 w-4.5" />}
            isDisabled={!canAsk || wanted === ""}
            label={t("ask.send")}
            size="sm"
            type="submit"
            variant="primary"
          />
        )}
      </form>
      {asked._tag === "None" ? (
        <Text type="supporting">{whyNot ?? about}</Text>
      ) : (
        <AskResult asked={asked} />
      )}
    </>
  );
}
