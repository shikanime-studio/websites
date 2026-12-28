import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useReported } from "../../hooks/drive/useReported";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** The name of a new folder. It stays open when the folder can't be made. */
export function NewFolderForm({
  folder,
  onMade,
}: {
  folder: string | undefined;
  onMade: () => void;
}) {
  const t = useWords();
  const { atoms } = useDrivePlace();
  const make = useAtomSet(atoms.makeFolder, { mode: "promiseExit" });
  const reported = useReported();
  const [text, setText] = useState("");
  const name = text.trim();
  const save = async () => {
    if (name && (await reported(make({ folder, name })))) onMade();
  };
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        hasAutoFocus
        label={t("drive.name")}
        onChange={setText}
        onEnter={() => void save()}
        value={text}
      />
      <Button
        clickAction={save}
        isDisabled={!name}
        label={t("drive.create")}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
