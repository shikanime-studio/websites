import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useNewSortie } from "../../hooks/useNewSortie";
import { useWords } from "../../i18n/messages";
import { withoutConvention, withoutShoot } from "../../lib/draft";
import { DraftLine } from "./DraftLine";

/** What it is, and the link: all it takes. The rest is on its own page. */
export function NewSortie() {
  const t = useWords();
  const { draft, change, titleStatus, isSubmitting, submit } = useNewSortie();
  return (
    <form
      className="border-border bg-body mx-auto flex w-full max-w-lg flex-col gap-5 border p-4 sm:p-8"
      onSubmit={submit}
    >
      <h1 className="studio-title">{t("start.title")}</h1>
      {/* With room for what is wrong with it, which would push the button. */}
      <div className="-mb-3 min-h-19">
        <TextInput
          isLabelHidden
          label={t("form.fieldTitle")}
          onChange={(title) => {
            change({ title });
          }}
          placeholder={t("form.fieldTitlePlaceholder")}
          size="lg"
          {...titleStatus}
          value={draft.title}
        />
      </div>
      {draft.convention ? (
        <DraftLine
          label={t("convention.title")}
          onRemove={() => {
            change(withoutConvention);
          }}
          text={draft.convention.name}
        />
      ) : null}
      {draft.kind === "shoot" ? (
        <DraftLine
          label={t("kind.shoot")}
          onRemove={() => {
            change(withoutShoot);
          }}
          text={
            draft.photographer
              ? t("start.asks", { name: draft.photographer.name })
              : t("start.ownShoot")
          }
        />
      ) : null}
      <Button
        isLoading={isSubmitting}
        label={t(isSubmitting ? "form.sending" : "start.submit")}
        size="lg"
        type="submit"
        variant="primary"
        width="100%"
      />
    </form>
  );
}
