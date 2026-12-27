import type { LucideIcon } from "lucide-react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChevronRight,
  MonitorSmartphone,
  ShieldCheck,
  SquareArrowOutUpRight,
} from "lucide-react";
import { Suspense } from "react";
import { useWords } from "../../i18n/messages";
import { session as studio } from "../../lib/auth-client";

const styles = stylex.create({
  clip: { overflow: "hidden" },
  lead: { maxWidth: "36rem" },
});

export const Route = createFileRoute("/settings/")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: AccountsCenterPage,
});

interface DetailRowProps {
  label: string;
  value: string;
  to: "/settings/profile" | "/settings/security";
  icon?: LucideIcon;
}

function DetailRow({ label, value, to, icon: Icon }: DetailRowProps) {
  return (
    <Link
      to={to}
      className="hover:bg-surface focus-visible:ring-primary flex items-center gap-3 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
    >
      {Icon ? (
        <Icon size={18} aria-hidden className="text-secondary shrink-0" />
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Text size="sm" weight="semibold">
          {label}
        </Text>
        <Text size="sm" color="secondary" maxLines={1}>
          {value}
        </Text>
      </span>
      <ChevronRight
        size={18}
        aria-hidden
        className="text-secondary/70 shrink-0"
      />
    </Link>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="studio-label">{title}</h2>
      {children}
    </section>
  );
}

function AccountsCenterPage() {
  const t = useWords();
  return (
    <div className="flex flex-col gap-8 pb-16">
      <header className="flex flex-col gap-2">
        <h1 className="studio-heading">{t("profilesAndDetails")}</h1>
        <Text size="sm" color="secondary" xstyle={styles.lead}>
          {t("overview.lead")}
        </Text>
      </header>
      <Suspense fallback={<StudioContentLoading />}>
        <Overview />
      </Suspense>
    </div>
  );
}

function Overview() {
  const t = useWords();
  const session = useAtomSuspense(studio.sessionAtom).value;
  const name = session?.user?.name ?? t("yourAccount");
  const email = session?.user?.email ?? "";

  return (
    <>
      <Section title={t("profiles")}>
        <Card padding={0} xstyle={styles.clip}>
          <Link
            to="/settings/profile"
            className="hover:bg-surface flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <Avatar name={name} src={session?.user?.image ?? ""} size="md" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Text size="sm" weight="semibold" maxLines={1}>
                {name}
              </Text>
              <Text size="sm" color="secondary" maxLines={1}>
                {email}
              </Text>
            </span>
            <ChevronRight
              size={18}
              aria-hidden
              className="text-secondary/70 shrink-0"
            />
          </Link>
          <Divider />
          <Link
            to="/settings/profile"
            className="text-accent block px-4 py-3 text-sm font-semibold hover:underline"
          >
            {t("overview.editProfile")}
          </Link>
        </Card>
      </Section>

      <Section title={t("details")}>
        <Card padding={0} xstyle={styles.clip}>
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
        </Card>
      </Section>

      <Section title={t("security")}>
        <Card padding={0} xstyle={styles.clip}>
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
        </Card>
      </Section>
    </>
  );
}
