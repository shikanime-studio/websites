import type { ReactElement } from "react";
import { useRef } from "react";

export interface FilePickerOptions {
  /** What a screen reader says of the field that the browser needs for it. */
  label: string;
  /** Takes what was picked, which is at least one file. */
  onPick: (files: readonly File[]) => void;
  /** Which files, as `accept` of a file field: all, unless it says so. */
  accept?: string | undefined;
}

/**
 * Lets people pick files of their device, from a button or from a menu. Put
 * `field` beside that, as only a field can ask the browser for files.
 */
export function useFilePicker({ label, onPick, accept }: FilePickerOptions): {
  readonly field: ReactElement;
  readonly pick: () => void;
} {
  const fieldRef = useRef<HTMLInputElement>(null);
  const field = (
    <input
      ref={fieldRef}
      accept={accept}
      aria-label={label}
      hidden
      multiple
      onChange={({ target }) => {
        const files = Array.from(target.files ?? []);
        // So that the same file can be picked again.
        target.value = "";
        if (files.length > 0) onPick(files);
      }}
      type="file"
    />
  );
  return { field, pick: () => fieldRef.current?.click() };
}
