import type { CalendarTroubleType } from "@shikanime-studio/sorties-sdk/contract";
import type { Plan } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useWords } from "../../i18n/messages";
import { FREE_BUSY_SCOPE } from "../../lib/scopes";

/** What a person can do about each kind of trouble. */
const remedies = {
  expired: "connect",
  refused: "connect",
  absent: "connect",
  closed: "wait",
  unreachable: "read",
} as const satisfies Record<CalendarTroubleType, "connect" | "read" | "wait">;

/** For someone whose own calendar is not read yet, or no longer. */
export function ConnectCalendar({
  isReading,
  onReadAgain,
  plan,
  trouble,
}: {
  isReading: boolean;
  onReadAgain: () => void;
  plan: Plan;
  trouble: CalendarTroubleType | null;
}) {
  const t = useWords();
  const calendar = plan.people.find((person) => person.isMe)?.calendar;
  if (calendar === "unshared") {
    return <Connect hint={t("plan.connectHint")} label={t("plan.connect")} />;
  }
  if (calendar !== "failed" || !trouble) return null;
  const hint = t(`plan.trouble.${trouble}`);
  switch (remedies[trouble]) {
    case "connect":
      return <Connect hint={hint} label={t("plan.connectAgain")} />;
    case "read":
      return (
        <div className="flex flex-col items-start gap-2" role="status">
          <Button
            isDisabled={isReading}
            label={t(isReading ? "plan.reading" : "plan.refresh")}
            onClick={onReadAgain}
            variant="secondary"
          />
          <p className="text-secondary text-sm">{hint}</p>
        </div>
      );
    case "wait":
      return (
        <p className="text-secondary text-sm" role="status">
          {hint}
        </p>
      );
  }
}

function Connect({ hint, label }: { hint: string; label: string }) {
  const connect = useConnectGoogle();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        clickAction={() => connect([FREE_BUSY_SCOPE])}
        label={label}
        variant="secondary"
      />
      <p className="text-secondary text-sm">{hint}</p>
    </div>
  );
}
