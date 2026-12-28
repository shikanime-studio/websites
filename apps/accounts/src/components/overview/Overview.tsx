import { Divider } from "@astryxdesign/core/Divider";
import { useAtomSuspense } from "@effect/atom-react";
import {
  MonitorSmartphone,
  ShieldCheck,
  SquareArrowOutUpRight,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import { session as studio } from "../../lib/auth-client";
import { DetailRow } from "./DetailRow";
import { OverviewSection } from "./OverviewSection";
import { ProfileRows } from "./ProfileRows";

/** The account at a glance, each line leading to its page. */
export function Overview() {
  const t = useWords();
  const session = useAtomSuspense(studio.sessionAtom).value;
  const name = session?.user?.name ?? t("yourAccount");
  const email = session?.user?.email ?? "";

  return (
    <>
      <OverviewSection title={t("profiles")}>
        <ProfileRows
          name={name}
          email={email}
          image={session?.user?.image ?? ""}
        />
      </OverviewSection>

      <OverviewSection title={t("details")}>
        <DetailRow
          label={t("overview.contact")}
          value={email || t("overview.addEmail")}
          to="/settings/profile"
        />
        <Divider />
        <DetailRow
          label={t("overview.name")}
          value={name}
          to="/settings/profile"
        />
      </OverviewSection>

      <OverviewSection title={t("security")}>
        <DetailRow
          icon={ShieldCheck}
          label={t("overview.signIn")}
          value={t("overview.signInHint")}
          to="/settings/security"
        />
        <Divider />
        <DetailRow
          icon={MonitorSmartphone}
          label={t("security.devices")}
          value={t("overview.devicesHint")}
          to="/settings/security"
        />
        <Divider />
        <DetailRow
          icon={SquareArrowOutUpRight}
          label={t("apps")}
          value={t("overview.appsHint")}
          to="/settings/security"
        />
      </OverviewSection>
    </>
  );
}
