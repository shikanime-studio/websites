import type { SortieForm } from "../../hooks/useNewSortie";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";
import { AskedPhotographer } from "../sortie/AskedPhotographer";

const SAMPLE_EMAIL = "photographer@example.com";

/** The photographer, asked from their page or by their address. */
export function PhotographerField({
  form: { draft, change, faults, statusOf },
}: {
  form: SortieForm;
}) {
  const t = useWords();
  return draft.photographer ? (
    <AskedPhotographer
      name={draft.photographer.name}
      onRemove={() => {
        change({ photographer: null });
      }}
    />
  ) : (
    <TextInput
      description={t("form.fieldPhotographerHint")}
      isOptional
      label={t("form.fieldPhotographer")}
      onChange={(photographerEmail) => {
        change({ photographerEmail });
      }}
      placeholder={SAMPLE_EMAIL}
      {...statusOf(faults.photographerEmail, t("form.emailInvalid"))}
      type="email"
      value={draft.photographerEmail}
    />
  );
}
