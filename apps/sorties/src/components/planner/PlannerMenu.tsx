import type { Plan } from "../../lib/types";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useWords } from "../../i18n/messages";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../../lib/scopes";

interface PlannerMenuProps {
  isReading: boolean;
  plan: Plan;
  /** The days to look in, or a time to type. */
  onAsk: (form: "days" | "time") => void;
  onReadAgain: () => void;
}

/** What only who runs the sortie can do. */
function useOwnerItems({ plan, onAsk }: PlannerMenuProps) {
  const t = useWords();
  const connect = useConnectGoogle();
  if (plan.viewer !== "owner") return [];
  const asks = [
    { label: t("plan.changeWindow"), form: "days" },
    { label: t("plan.type"), form: "time" },
  ] as const;
  const allowEvent = {
    label: t("plan.allowEvent"),
    onClick: () => {
      void connect([FREE_BUSY_SCOPE, EVENTS_SCOPE]);
    },
  };
  return [
    ...asks.map(({ label, form }) => ({
      label,
      onClick: () => {
        onAsk(form);
      },
    })),
    ...(plan.canWriteEvent ? [] : [allowEvent]),
  ];
}

/** What is not needed every time: reading again, and what the owner sets. */
export function PlannerMenu(props: PlannerMenuProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const ownerItems = useOwnerItems(props);
  const { isReading, onReadAgain } = props;
  return (
    <MoreMenu
      alignment="end"
      items={[
        {
          label: t(isReading ? "plan.reading" : "plan.refresh"),
          isDisabled: isReading || onlineOnly.isDisabled === true,
          onClick: onReadAgain,
        },
        ...ownerItems,
      ]}
      label={t("plan.menu")}
      size="sm"
    />
  );
}
