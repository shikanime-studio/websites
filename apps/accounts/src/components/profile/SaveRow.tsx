import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Task } from "@shikanime-studio/foundation/task";
import { useWords } from "../../i18n/messages";
import { Needing } from "../needs/Needing";

/** The button that saves a part of the profile, and how that went. */
export function SaveRow({
  label,
  saving,
  canSave,
  onSave,
}: {
  /** What it saves, as a page has several of these. */
  label: string;
  saving: Task;
  /** Whether there is something new that could be saved. */
  canSave: boolean;
  onSave: () => void;
}) {
  const t = useWords();
  const isSaving = Task.$is("Running")(saving);
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {Task.$is("Done")(saving) && (
          <Text size="sm" color="secondary">
            {t("profile.saved")}
          </Text>
        )}
        <Needing of="connection">
          {(off) => (
            <Button
              label={label}
              variant="primary"
              isDisabled={!canSave}
              {...off}
              isLoading={isSaving}
              onClick={onSave}
            />
          )}
        </Needing>
      </div>
      {/* Below the button, which would move away from the finger otherwise. */}
      {Task.$is("Failed")(saving) && (
        <Text color="accent" size="sm" weight="semibold" role="alert">
          {saving.why}
        </Text>
      )}
    </>
  );
}
