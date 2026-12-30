import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

/** Asks for a name. It stays open when the name can't be used. */
export function NameForm({
  before = "",
  action,
  onSave,
  onDone,
}: {
  /** The name until now. */
  before?: string;
  /** What the key says. */
  action: string;
  /** Whether it worked. */
  onSave: (name: string) => Promise<boolean>;
  onDone: () => void;
}) {
  const t = useWords();
  const [text, setText] = useState(before);
  const name = text.trim();
  const isReady = name !== "" && name !== before;
  const save = async () => {
    if (isReady && (await onSave(name))) onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        hasAutoFocus
        label={t("files.name")}
        onChange={setText}
        onEnter={() => void save()}
        value={text}
      />
      <Button
        clickAction={save}
        isDisabled={!isReady}
        label={action}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
