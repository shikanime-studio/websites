import type { ButtonProps } from "@astryxdesign/core/Button";
import type { FilePickerOptions } from "../../useFilePicker";
import { Button } from "@astryxdesign/core/Button";
import { useFilePicker } from "../../useFilePicker";

export interface StudioFilePickerProps
  extends
    Omit<ButtonProps, "clickAction" | "label" | "onClick">,
    Pick<FilePickerOptions, "accept" | "onPick"> {
  /** What the button says. */
  label: string;
  /** What the field is called, where the button says too little of it. */
  fieldLabel?: string;
}

/** The button that opens the files of the device. */
export function StudioFilePicker({
  label,
  fieldLabel = label,
  accept,
  onPick,
  ...button
}: StudioFilePickerProps) {
  const { field, pick } = useFilePicker({ label: fieldLabel, accept, onPick });
  return (
    <>
      {field}
      <Button {...button} label={label} onClick={pick} />
    </>
  );
}
