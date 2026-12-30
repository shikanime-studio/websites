import type { ProfileForm } from "../../hooks/useMyProfile";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** Saves the page, and says whether that worked. */
export function SaveProfile({ form: { save, saving } }: { form: ProfileForm }) {
  const t = useWords();
  const isSaving = saving.state === "saving";
  return (
    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
      <Button
        isDisabled={isSaving}
        isLoading={isSaving}
        label={t("profile.save")}
        onClick={() => {
          void save();
        }}
        variant="primary"
      />
      {saving.state === "saved" ? (
        <span className="text-secondary text-xs">{t("profile.saved")}</span>
      ) : null}
      {saving.state === "failed" ? (
        <span className="text-xs" role="alert">
          {saving.reason}
        </span>
      ) : null}
    </div>
  );
}
