import type { Saving } from "../../lib/saving";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** The button that saves a part of the profile, and how that went. */
export function SaveRow({
  label,
  saving,
  canSave,
  onSave,
}: {
  /** What it saves, as a page has several of these. */
  label: string;
  saving: Saving;
  /** Whether there is something new that could be saved. */
  canSave: boolean;
  onSave: () => void;
}) {
  const t = useWords();
  const isSaving = saving._tag === "saving";
  return (
    <>
      <div className="flex items-center justify-end gap-3">
        {saving._tag === "saved" && (
          <Text size="sm" color="secondary">
            {t("profile.saved")}
          </Text>
        )}
        <Button
          label={isSaving ? t("profile.saving") : label}
          variant="primary"
          isDisabled={isSaving || !canSave}
          onClick={onSave}
        />
      </div>
      {/* Below the button, which would move away from the finger otherwise. */}
      {saving._tag === "failed" && (
        <Text color="accent" size="sm" weight="semibold" role="alert">
          {saving.why}
        </Text>
      )}
    </>
  );
}
