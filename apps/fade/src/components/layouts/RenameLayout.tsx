import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioIconButton } from "@shikanime-studio/design";
import { Check } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

/** Asks for another name, which no other layout may have. */
export function RenameLayout({
  name: before,
  taken,
  onClose,
  onRename,
}: {
  name: string;
  taken: readonly string[];
  onClose: () => void;
  onRename: (to: string) => void;
}) {
  const t = useWords();
  const [name, setName] = useState(before);
  const wanted = name.trim();
  const isTaken = taken.includes(wanted);
  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (!wanted || isTaken) return;
        onClose();
        if (wanted !== before) onRename(wanted);
      }}
    >
      <TextInput
        hasAutoFocus
        isLabelHidden
        label={t("layout.name")}
        size="sm"
        {...(isTaken && {
          status: { type: "error", message: t("layout.taken") },
        })}
        width="100%"
        value={name}
        onChange={setName}
      />
      <StudioIconButton
        icon={<Check className="h-4 w-4" />}
        isDisabled={!wanted || isTaken}
        label={t("layout.renameDone")}
        size="sm"
        type="submit"
        variant="ghost"
      />
    </form>
  );
}
