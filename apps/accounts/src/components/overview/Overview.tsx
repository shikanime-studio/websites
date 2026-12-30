import { Divider } from "@astryxdesign/core/Divider";
import { useAtomSuspense } from "@effect/atom-react";
import {
  ChartNoAxesColumn,
  MonitorSmartphone,
  ShieldCheck,
  SquareArrowOutUpRight,
} from "lucide-react";
import { Fragment } from "react";
import { useWords } from "../../i18n/messages";
import { session as studio } from "../../lib/auth-client";
import { DetailRow } from "./DetailRow";
import { OverviewSection } from "./OverviewSection";
import { ProfileRows } from "./ProfileRows";

/** What the apps say of someone, and what is still missing. */
function Details({
  name,
  handle,
  email,
}: {
  name: string;
  handle: string | null | undefined;
  email: string;
}) {
  const t = useWords();
  const rows = [
    [t("overview.contact"), email || t("overview.addEmail")],
    [t("overview.name"), name],
    [t("profile.handle"), handle ?? t("overview.chooseHandle")],
  ] as const;
  return (
    <OverviewSection title={t("details")}>
      {rows.map(([label, value], at) => (
        <Fragment key={label}>
          {at > 0 && <Divider />}
          <DetailRow label={label} value={value} to="/settings/profile" />
        </Fragment>
      ))}
    </OverviewSection>
  );
}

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

      <Details email={email} handle={session?.user?.username} name={name} />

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

      <OverviewSection title={t("usage")}>
        <DetailRow
          icon={ChartNoAxesColumn}
          label={t("overview.usage")}
          value={t("overview.usageHint")}
          to="/settings/usage"
        />
      </OverviewSection>
    </>
  );
}
