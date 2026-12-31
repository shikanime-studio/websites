import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioIconButton } from "@shikanime-studio/design";
import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

interface AskFormProps {
  /** What the field is for, to those who don't see where it is. */
  label: string;
  example: string;
  canAsk: boolean;
  isWorking: boolean;
  hasAutoFocus?: boolean;
  onAsk: (text: string) => void;
  onStop: () => void;
}

/** A line to ask a model something in, and to stop it. */
export function AskForm({
  label,
  example,
  canAsk,
  isWorking,
  hasAutoFocus = false,
  onAsk,
  onStop,
}: AskFormProps) {
  const t = useWords();
  const [text, setText] = useState("");
  const wanted = text.trim();
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canAsk || isWorking || wanted === "") return;
        onAsk(wanted);
        setText("");
      }}
    >
      <div className="min-w-0 flex-1">
        <TextInput
          hasAutoFocus={hasAutoFocus}
          isDisabled={!canAsk}
          isLabelHidden
          label={label}
          onChange={setText}
          placeholder={example}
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
          onClick={onStop}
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
  );
}
