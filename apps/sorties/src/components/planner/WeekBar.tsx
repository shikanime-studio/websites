import type { AgendaDay } from "../../lib/planner/agenda";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioIconButton } from "@shikanime-studio/design";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { formatDays } from "../../lib/format";

/** Which week is shown, with the one before and after it a press away. */
export function WeekBar({
  days,
  week,
  weeks,
  onChange,
}: {
  days: readonly AgendaDay[];
  week: number;
  weeks: { readonly first: number; readonly last: number };
  onChange: (week: number) => void;
}) {
  const t = useWords();
  const lang = useLocale();
  const from = days[0]?.date;
  const to = days.at(-1)?.date;
  return (
    <div className="flex items-center justify-between gap-2">
      <StudioIconButton
        icon={<ChevronLeft size={20} />}
        isDisabled={week <= weeks.first}
        label={t("plan.weekBefore")}
        onClick={() => {
          onChange(week - 1);
        }}
        variant="secondary"
      />
      <span aria-live="polite" className="text-center text-sm font-medium">
        {from && to ? formatDays({ from, to }, lang, "medium") : null}
      </span>
      <StudioIconButton
        icon={<ChevronRight size={20} />}
        isDisabled={week >= weeks.last}
        label={t("plan.weekAfter")}
        onClick={() => {
          onChange(week + 1);
        }}
        variant="secondary"
      />
    </div>
  );
}
