import { Button } from "@astryxdesign/core/Button";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useFormDraft } from "../../hooks/useFormDraft";
import { useWords } from "../../i18n/messages";
import { formDrafts } from "../../lib/draft";
import { instantAt } from "../../lib/planner/zone";

/** A date of the owner's own, whatever the calendars say. */
export function OwnDate({
  token,
  timeZone,
  isBusy,
  onChoose,
}: {
  token: string;
  timeZone: string;
  isBusy: boolean;
  /** Whether the date was set. */
  onChoose: (startsAt: number) => Promise<boolean>;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const {
    value: own,
    change,
    forget,
  } = useFormDraft(formDrafts.time(token), null);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <DateTimeInput
        hourFormat="24h"
        label={t("plan.own")}
        onChange={(next) => {
          change(() => next ?? null);
        }}
        timeIncrement={15}
        {...(own ? { value: own } : {})}
      />
      {own ? (
        <Button
          isLoading={isBusy}
          label={t("plan.setOwn")}
          onClick={() => {
            void onChoose(instantAt(own.slice(0, 16), timeZone)).then(
              (isSet) => {
                if (isSet) forget();
              },
            );
          }}
          variant="secondary"
          {...onlineOnly}
        />
      ) : null}
    </div>
  );
}
