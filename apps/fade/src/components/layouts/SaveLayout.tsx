import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

/** A name that is there already is for the layout as it is now. */
export function SaveLayout({ onSave }: { onSave: (name: string) => void }) {
  const t = useWords();
  const [name, setName] = useState("");
  const wanted = name.trim();
  return (
    <form
      className="grid max-w-sm grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!wanted) return;
        onSave(wanted);
        setName("");
      }}
    >
      <TextInput
        label={t("layout.new")}
        size="sm"
        width="100%"
        value={name}
        onChange={setName}
      />
      <StudioIconButton
        icon={<Plus className="h-4 w-4" />}
        isDisabled={!wanted}
        label={t("layout.save")}
        size="sm"
        type="submit"
        variant="secondary"
      />
    </form>
  );
}
