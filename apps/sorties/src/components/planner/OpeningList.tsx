import type { Opening } from "../../lib/planner/planner";
import type { Plan } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useWords } from "../../i18n/messages";
import { formatInterval, formatTime } from "../../lib/format";
import { chosenInterval } from "../../lib/planner/planner";

/** What is listed before asking for other days makes more sense. */
const MOST_OPENINGS = 4;

/** The first times that suit everyone, for the owner to choose from. */
export function OpeningList({
  openings,
  plan,
  isBusy,
  onChoose,
}: {
  openings: readonly Opening[];
  plan: Plan;
  isBusy: boolean;
  onChoose: (startsAt: number) => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const chosenAt = chosenInterval(plan)?.startsAt;
  if (openings.length === 0) {
    return <p className="text-sm">{t("plan.noOpening")}</p>;
  }
  return (
    <ul className="border-border border-t">
      {openings.slice(0, MOST_OPENINGS).map((opening) => (
        <li
          className="border-border flex items-center justify-between gap-3 border-b py-2"
          key={opening.startsAt}
        >
          <OpeningTime opening={opening} timeZone={plan.timezone} />
          {opening.startsAt === chosenAt ? (
            <span className="studio-label flex items-center gap-2">
              <span className="studio-led" />
              {t("plan.chosen")}
            </span>
          ) : plan.viewer === "owner" ? (
            <Button
              isDisabled={isBusy}
              label={t("plan.choose")}
              onClick={() => {
                onChoose(opening.startsAt);
              }}
              size="sm"
              variant="secondary"
              {...onlineOnly}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function OpeningTime({
  opening,
  timeZone,
}: {
  opening: Opening;
  timeZone: string;
}) {
  const t = useWords();
  const lang = useLocale();
  return (
    <span className="min-w-0 text-sm">
      {formatInterval(opening, timeZone, lang)}
      {opening.freeUntil > opening.endsAt ? (
        <span className="text-secondary">
          {" · "}
          {t("plan.freeUntil", {
            time: formatTime(opening.freeUntil, timeZone, lang),
          })}
        </span>
      ) : null}
    </span>
  );
}
