import type { ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import type { AddingImages } from "../../hooks/ask/useAddingImages";
import { ChatComposer, ChatComposerInput } from "@astryxdesign/core/Chat";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { isWorkingAtom } from "../../lib/ask/ask-atoms";
import { AddedImages } from "./AddedImages";
import { ComposerKeys } from "./ComposerKeys";
import { ModelSelector } from "./ModelSelector";

interface AskComposerProps {
  canAsk: boolean;
  images: AddingImages;
  onAsk: (text: string) => void;
  onStop: () => void;
}

/** The field to say something in, with images, and to stop the answer. */
export function AskComposer({
  canAsk,
  images,
  onAsk,
  onStop,
}: AskComposerProps) {
  const t = useWords();
  const [text, setText] = useState("");
  const isWorking = useAtomValue(isWorkingAtom);
  const canSend = canAsk && !isWorking && text.trim() !== "";
  const send = () => {
    if (!canSend) return;
    onAsk(text.trim());
    setText("");
  };
  return (
    <ChatComposer
      aria-label={t("ask")}
      // The name of a model can be long, and the keys beside it have to fit.
      className="[&_:has(>[data-model])]:min-w-0"
      density="compact"
      elevation="none"
      drawer={<AddedImages images={images} />}
      footerActions={<ComposerKeys images={images} isOff={!canAsk} />}
      input={
        <ComposerInput
          canSend={canSend}
          isOff={!canAsk}
          onFiles={images.addFiles}
        />
      }
      onChange={setText}
      onSubmit={send}
      role="group"
      sendActions={<ModelKey />}
      sendButton={
        <SendOrStop canSend={canSend} onSend={send} onStop={onStop} />
      }
      value={text}
    />
  );
}

/** It makes room for the keys beside it. */
function ModelKey() {
  return (
    <div className="min-w-0" data-model>
      <ModelSelector
        isDisabled={useAtomValue(isWorkingAtom)}
        placement="above"
        size="sm"
        variant="ghost"
        width="100%"
      />
    </div>
  );
}

interface SendOrStopProps {
  canSend: boolean;
  onSend: () => void;
  onStop: () => void;
}

function SendOrStop({ canSend, onSend, onStop }: SendOrStopProps) {
  const t = useWords();
  return useAtomValue(isWorkingAtom) ? (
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
      isDisabled={!canSend}
      label={t("ask.send")}
      onClick={onSend}
      size="sm"
      variant="primary"
    />
  );
}

interface ComposerInputProps {
  canSend: boolean;
  isOff: boolean;
  onFiles: (files: File[]) => void;
}

function ComposerInput({ canSend, isOff, onFiles }: ComposerInputProps) {
  const t = useWords();
  const handleRef = useRef<ChatComposerInputHandle>(null);
  // On the next visit it may be there already, and must not take the keys.
  const isPhone = useIsPhone();
  const [isAskedFor] = useState(
    () => isPhone || document.activeElement !== document.body,
  );
  useEffect(() => {
    if (isAskedFor) handleRef.current?.focus();
  }, [isAskedFor]);
  return (
    <ChatComposerInput
      handleRef={handleRef}
      isDisabled={isOff}
      label={t("ask")}
      onFiles={onFiles}
      onKeyDown={(event) => {
        // The field empties itself on Enter, also when nothing can be sent.
        const isSending = event.key === "Enter" && !event.shiftKey;
        const isComposing = event.nativeEvent.isComposing;
        if (isSending && !isComposing && !canSend) event.preventDefault();
      }}
      pasteAsToken={false}
      placeholder={t("ask.example")}
    />
  );
}
