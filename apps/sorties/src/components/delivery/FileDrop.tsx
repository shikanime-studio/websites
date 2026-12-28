import { FileInput } from "@astryxdesign/core/FileInput";
import { useWords } from "../../i18n/messages";

/** Where files are dropped, and which one is on its way. */
export function FileDrop({
  label,
  hint,
  isDisabled,
  sending,
  onDrop,
}: {
  label: string;
  hint: string;
  isDisabled: boolean;
  /** Which file is on its way, out of how many. */
  sending: { readonly done: number; readonly total: number } | null;
  onDrop: (input: File | File[] | null) => Promise<void>;
}) {
  const t = useWords();
  return (
    <>
      <FileInput
        changeAction={onDrop}
        description={hint}
        isDisabled={isDisabled || sending !== null}
        isLoading={sending !== null}
        isMultiple
        label={label}
        mode="dropzone"
        onChange={() => {}}
        value={null}
      />
      <p aria-live="polite" className="text-secondary text-sm empty:hidden">
        {sending ? t("files.sending", { ...sending }) : null}
      </p>
    </>
  );
}
