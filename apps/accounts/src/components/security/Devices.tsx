import type { ActiveSessionType } from "../../lib/atoms";
import { Badge } from "@astryxdesign/core/Badge";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { MonitorSmartphone } from "lucide-react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { sessionsAtom } from "../../lib/atoms";
import { session as studio } from "../../lib/auth-client";
import { deviceOf } from "../../lib/device";
import { SecurityCard } from "./SecurityCard";
import { SignOutOthers } from "./SignOutOthers";

/** Where the account is signed in, this device first. */
export function Devices() {
  const t = useWords();
  const session = getOrElse(useAtomValue(studio.sessionAtom), () => null);
  const others = useAtomSuspense(sessionsAtom).value.filter(
    ({ id }) => id !== session?.session?.id,
  );

  return (
    <SecurityCard
      icon={MonitorSmartphone}
      title={t("security.devices")}
      hint={t("security.devicesHint")}
      action={others.length > 0 ? <SignOutOthers /> : null}
    >
      <Divider />
      <ul className="flex flex-col">
        <li className="flex items-center justify-between gap-4 py-3">
          <div className="flex flex-col gap-0.5">
            <Text size="sm" weight="medium">
              {t("security.thisDevice")}
            </Text>
            <Text size="sm" color="secondary">
              {t("security.current")}
            </Text>
          </div>
          <Badge variant="neutral" label={t("security.active")} />
        </li>
        {others.map((other) => (
          <OtherDevice key={other.id} session={other} />
        ))}
      </ul>
    </SecurityCard>
  );
}

function OtherDevice({
  session: { userAgent, createdAt, ipAddress },
}: {
  session: ActiveSessionType;
}) {
  const t = useWords();
  const day = useDay();
  const device = deviceOf(userAgent);
  return (
    <li className="border-border flex flex-col gap-0.5 border-t py-3">
      <Text size="sm" weight="medium">
        {device ? t("security.device", device) : t("security.unknownDevice")}
      </Text>
      <Text size="sm" color="secondary">
        {t("security.signedIn", { date: day(createdAt) })}
        {ipAddress ? ` · ${ipAddress}` : ""}
      </Text>
    </li>
  );
}
