import type { Plan } from "../../lib/types";
import { Banner } from "@astryxdesign/core/Banner";
import { useLocale } from "@astryxdesign/core/i18n";
import { useWords } from "../../i18n/messages";
import { formatInterval } from "../../lib/format";

/** Says what came into people's calendars since the date was chosen. */
export function ClashBanner({ plan }: { plan: Plan }) {
  const t = useWords();
  const lang = useLocale();
  const clashes = plan.people.flatMap((person) =>
    person.clashes.map((clash) =>
      t("plan.clash", {
        name: person.name,
        time: formatInterval(clash, plan.timezone, lang),
      }),
    ),
  );
  return clashes.length > 0 ? (
    <Banner
      description={clashes.join(" · ")}
      status="warning"
      title={t("plan.clashTitle")}
    />
  ) : null;
}
