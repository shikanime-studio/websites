import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { subjectText } from "@shikanime-studio/sdk/subjects";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";
import { isOver } from "../../lib/conventions";

/** Sorties fills in the rest, for whoever goes to change and send around. */
export function PlanSortie({ convention }: { convention: ConventionType }) {
  const t = useWords();
  const today = new Date().toISOString().slice(0, 10);
  const isPast = isOver(convention.days, today);
  return (
    <div className="flex flex-col items-start gap-2">
      <StudioLeavingButton
        href={`${SORTIES_SITE}/?about=${subjectText({ app: "reiya", key: convention.slug })}`}
        isDisabled={isPast}
        label={t("convention.plan")}
        size="lg"
        variant="primary"
      />
      <p className="text-secondary text-sm">
        {t(isPast ? "convention.over" : "convention.planHint")}
      </p>
    </div>
  );
}
