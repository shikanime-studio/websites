import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";

interface FilePickerProps {
  onPick: (files: Array<File>) => void;
  /** Why what was picked before could not be sent. */
  message: string | undefined;
}

/** The button that opens the files of the device. */
export function FilePicker({ onPick, message }: FilePickerProps) {
  const t = useWords();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        className="hidden"
        type="file"
        multiple
        ref={inputRef}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          if (files.length > 0) {
            onPick(files);
          }
        }}
      />
      <Button
        label={t("send.choose")}
        variant="primary"
        clickAction={() => inputRef.current?.click()}
        width="100%"
      />
      {message ? <Text color="secondary">{message}</Text> : null}
    </>
  );
}
