import type {
  NewShootPerson,
  ShootTask,
} from "@shikanime-studio/fade-sdk/shoot";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Option } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { personFrom } from "../../lib/sharing/shoot-person";
import { TaskSelector } from "./TaskSelector";

/** Someone for the shoot, by their name or an address to invite. */
export function AddPerson({
  isDisabled,
  isAdding = false,
  onAdd,
}: {
  readonly isDisabled: boolean;
  readonly isAdding?: boolean;
  /** Says whether they are on the shoot now. */
  readonly onAdd: (person: NewShootPerson) => boolean | Promise<boolean>;
}) {
  const t = useWords();
  const [written, setWritten] = useState("");
  const [task, setTask] = useState<ShootTask>("cosplayer");
  const [isWrong, setIsWrong] = useState(false);

  const add = async () => {
    if (isDisabled || isAdding || !written.trim()) return;
    const person = Option.getOrNull(personFrom(written, task));
    setIsWrong(person === null);
    if (person !== null && (await onAdd(person))) setWritten("");
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1 basis-56">
        <TextInput
          isDisabled={isDisabled}
          label={t("shoot.addPerson")}
          onChange={(value) => {
            setWritten(value);
            setIsWrong(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            // The form around it is not done yet.
            event.preventDefault();
            void add();
          }}
          value={written}
          width="100%"
          {...(isWrong && {
            status: { type: "error", message: t("sharing.badEmail") },
          })}
        />
      </div>
      <TaskSelector
        isDisabled={isDisabled}
        label={t("shoot.theirTask")}
        onChange={setTask}
        task={task}
      />
      <Button
        isDisabled={isDisabled || !written.trim()}
        isLoading={isAdding}
        label={t("shoot.add")}
        onClick={() => void add()}
        variant="secondary"
      />
    </div>
  );
}
