import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useNewSortie } from "../../hooks/useNewSortie";
import { useWords } from "../../i18n/messages";
import { formatDay } from "../../lib/format";
import { dateRange } from "../../lib/planner/zone";
import { isSortieKind } from "../../lib/sortie/sortie";
import { ConventionLine } from "../convention/ConventionLine";

/** What it is, and the link: all it takes to begin. */
export function QuickSortie() {
  const t = useWords();
  const lang = useLocale();
  const { draft, change, days, faults, statusOf, isSubmitting, submit } =
    useNewSortie();
  const lastDay =
    dateRange(days.windowStart, days.windowDays).at(-1) ?? days.windowStart;

  return (
    <section className="border-border bg-body mx-auto flex w-full max-w-lg flex-col border">
      <p className="studio-label border-border border-b px-6 py-3">
        {t("form.title")}
      </p>
      <form className="flex flex-col gap-5 p-6 sm:p-8" onSubmit={submit}>
        <h1 className="studio-title">{t("start.title")}</h1>
        <SegmentedControl
          label={t("form.kind")}
          layout="fill"
          onChange={(value) => {
            if (isSortieKind(value)) change({ kind: value });
          }}
          value={draft.kind}
        >
          <SegmentedControlItem label={t("kind.outing")} value="outing" />
          <SegmentedControlItem label={t("kind.shoot")} value="shoot" />
        </SegmentedControl>
        <TextInput
          label={t("form.fieldTitle")}
          onChange={(title) => {
            change({ title });
          }}
          placeholder={t("form.fieldTitlePlaceholder")}
          size="lg"
          {...statusOf(faults.title, t("form.fieldRequired"))}
          value={draft.title}
        />
        <ConventionLine
          convention={draft.convention}
          onRemove={() => {
            change({ convention: null });
          }}
        />
        <Button
          isLoading={isSubmitting}
          label={t(isSubmitting ? "form.sending" : "start.submit")}
          size="lg"
          type="submit"
          variant="primary"
          width="100%"
        />
        <div className="flex flex-col items-start gap-2">
          {draft.knowsDate ? null : (
            <p className="text-secondary text-sm">
              {t("start.days", {
                from: formatDay(days.windowStart, lang),
                to: formatDay(lastDay, lang),
              })}
            </p>
          )}
          {draft.kind === "shoot" && draft.photographer ? (
            <p className="text-secondary text-sm">
              {t("start.asks", { name: draft.photographer.name })}
            </p>
          ) : null}
          {draft.location.place ? (
            <p className="text-secondary text-sm">
              {draft.location.place.label}
            </p>
          ) : null}
          <Button
            href="/new"
            label={t("start.more")}
            size="sm"
            variant="secondary"
          />
        </div>
      </form>
    </section>
  );
}
