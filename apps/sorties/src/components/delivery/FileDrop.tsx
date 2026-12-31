import type { Progress } from "../../lib/delivery/send";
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
  /** Null while none are sent. */
  sending: Progress | null;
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
