import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** The two ways out of a form on the page of a sortie. */
export function SaveOrCancel({
  isDisabled = false,
  isSaving,
  label,
  onCancel,
  tooltip,
}: {
  isDisabled?: boolean | undefined;
  isSaving: boolean;
  /** Of what saves it. */
  label: string;
  onCancel: () => void;
  tooltip?: string | undefined;
}) {
  const t = useWords();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        isDisabled={isDisabled}
        isLoading={isSaving}
        label={label}
        type="submit"
        variant="secondary"
        {...(tooltip !== undefined && { tooltip })}
      />
      <Button label={t("place.cancel")} onClick={onCancel} variant="ghost" />
    </div>
  );
}
