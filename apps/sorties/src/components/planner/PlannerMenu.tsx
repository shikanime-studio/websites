import type { Plan } from "../../lib/types";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useWords } from "../../i18n/messages";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../../lib/scopes";

/** What is not needed every time: reading again, and what the owner sets. */
export function PlannerMenu({
  isReading,
  plan,
  onAsk,
  onReadAgain,
}: {
  isReading: boolean;
  plan: Plan;
  /** The days to look in, or a time to type. */
  onAsk: (form: "days" | "time") => void;
  onReadAgain: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const connect = useConnectGoogle();
  const isOwner = plan.viewer === "owner";
  return (
    <MoreMenu
      alignment="end"
      items={[
        {
          label: t(isReading ? "plan.reading" : "plan.refresh"),
          isDisabled: isReading || onlineOnly.isDisabled === true,
          onClick: onReadAgain,
        },
        ...(isOwner
          ? [
              {
                label: t("plan.changeWindow"),
                onClick: () => {
                  onAsk("days");
                },
              },
              {
                label: t("plan.type"),
                onClick: () => {
                  onAsk("time");
                },
              },
            ]
          : []),
        ...(isOwner && !plan.canWriteEvent
          ? [
              {
                label: t("plan.allowEvent"),
                onClick: () => {
                  void connect([FREE_BUSY_SCOPE, EVENTS_SCOPE]);
                },
              },
            ]
          : []),
      ]}
      label={t("plan.menu")}
      size="sm"
    />
  );
}
