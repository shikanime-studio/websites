import type { Plan } from "../../lib/types";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useFreshPlan } from "../../hooks/useFreshPlan";
import { useWords } from "../../i18n/messages";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../../lib/scopes";

/** What is not needed every time: reading again, and what the owner sets. */
export function PlannerMenu({
  plan,
  token,
  onChangeWindow,
}: {
  plan: Plan;
  token: string;
  onChangeWindow: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isReading, readAgain } = useFreshPlan(token, plan);
  const connect = useConnectGoogle();
  const isOwner = plan.viewer === "owner";
  return (
    <MoreMenu
      alignment="end"
      items={[
        {
          label: t(isReading ? "plan.reading" : "plan.refresh"),
          isDisabled: isReading || onlineOnly.isDisabled === true,
          onClick: () => {
            void readAgain();
          },
        },
        ...(isOwner
          ? [{ label: t("plan.changeWindow"), onClick: onChangeWindow }]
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
