import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioIconButton } from "@shikanime-studio/design";
import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { Needing } from "../attention/Needing";

interface AskFieldsProps {
  /** What the field is for, to those who don't see where it is. */
  label: string;
  example: string;
  canAsk: boolean;
  isWorking: boolean;
  hasAutoFocus?: boolean;
  onAsk: (text: string) => void;
  onStop: () => void;
}

interface AskFormProps extends AskFieldsProps {
  /** Whether what answers is over the internet. */
  isRemote?: boolean | undefined;
}

/**
 * A line to ask a model something in, and to stop it. What was typed stays when
 * the connection goes.
 */
export function AskForm({ isRemote = false, ...fields }: AskFormProps) {
  return isRemote ? (
    <Needing of="connection">
      <AskFields {...fields} />
    </Needing>
  ) : (
    <AskFields {...fields} />
  );
}

function AskFields({
  label,
  example,
  canAsk,
  isWorking,
  hasAutoFocus = false,
  onAsk,
  onStop,
}: AskFieldsProps) {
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
        <StopKey key="stop" onStop={onStop} />
      ) : (
        <SendKey key="send" isDisabled={!canAsk || wanted === ""} />
      )}
    </form>
  );
}

function StopKey({ onStop }: { onStop: () => void }) {
  const t = useWords();
  return (
    <StudioIconButton
      icon={<Square aria-hidden className="h-4 w-4" />}
      label={t("ask.stop")}
      onClick={onStop}
      size="sm"
      variant="secondary"
    />
  );
}

function SendKey({ isDisabled }: { isDisabled: boolean }) {
  const t = useWords();
  return (
    <StudioIconButton
      icon={<ArrowUp aria-hidden className="h-4.5 w-4.5" />}
      isDisabled={isDisabled}
      label={t("ask.send")}
      size="sm"
      type="submit"
      variant="primary"
    />
  );
}
