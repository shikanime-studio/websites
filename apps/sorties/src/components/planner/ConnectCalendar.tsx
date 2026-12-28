import type { Plan } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useWords } from "../../i18n/messages";
import { FREE_BUSY_SCOPE } from "../../lib/scopes";

/** For someone whose own calendar is not read yet, or no longer. */
export function ConnectCalendar({ plan }: { plan: Plan }) {
  const t = useWords();
  const connect = useConnectGoogle();
  const calendar = plan.people.find((person) => person.isMe)?.calendar;
  if (calendar !== "unshared" && calendar !== "failed") return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        clickAction={() => connect([FREE_BUSY_SCOPE])}
        label={t("plan.connect")}
        variant="secondary"
      />
      <p className="text-secondary text-sm">{t("plan.connectHint")}</p>
    </div>
  );
}
