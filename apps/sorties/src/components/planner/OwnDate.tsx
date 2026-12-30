import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import { Button } from "@astryxdesign/core/Button";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { instantAt } from "../../lib/planner/zone";

/** A date of the owner's own, whatever the calendars say. */
export function OwnDate({
  timeZone,
  isBusy,
  onChoose,
}: {
  timeZone: string;
  isBusy: boolean;
  onChoose: (startsAt: number) => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const [own, setOwn] = useState<ISODateTimeString>();
  return (
    <div className="flex flex-wrap items-end gap-3">
      <DateTimeInput
        hourFormat="24h"
        label={t("plan.own")}
        onChange={setOwn}
        timeIncrement={15}
        {...(own ? { value: own } : {})}
      />
      {own ? (
        <Button
          isLoading={isBusy}
          label={t("plan.setOwn")}
          onClick={() => {
            onChoose(instantAt(own.slice(0, 16), timeZone));
          }}
          variant="secondary"
          {...onlineOnly}
        />
      ) : null}
    </div>
  );
}
