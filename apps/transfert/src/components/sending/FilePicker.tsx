import { Button } from "@astryxdesign/core/Button";
import { useRef } from "react";

interface FilePickerProps {
  label: string;
  variant: "primary" | "secondary";
  onPick: (files: readonly File[]) => void;
}

/** The button that opens the files of the device. */
export function FilePicker({ label, variant, onPick }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        aria-label={label}
        className="hidden"
        type="file"
        multiple
        ref={inputRef}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // So that a file that was left out can be chosen again.
          event.target.value = "";
          if (files.length > 0) onPick(files);
        }}
      />
      <Button
        label={label}
        variant={variant}
        clickAction={() => inputRef.current?.click()}
        width="100%"
      />
    </>
  );
}
