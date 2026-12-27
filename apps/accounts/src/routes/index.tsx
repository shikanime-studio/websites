import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../i18n/messages";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { OneTapPrompt } from "@shikanime-studio/app/one-tap-prompt";
import { StudioHero, StudioMark } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import {
  ChevronRight,
  Fingerprint,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";
import { useWords } from "../i18n/messages";
import { SITE } from "../lib/config";
import { isSignedIn } from "../lib/signed-in";

const styles = stylex.create({
  clip: { overflow: "hidden" },
  grow: { flex: "1" },
  lead: { maxWidth: "32rem" },
});

export const Route = createFileRoute("/")({
  loader: async () => {
    if (await isSignedIn()) {
      throw redirect({ to: "/settings" });
    }
    return null;
  },
  component: HomePage,
});

const FEATURES: Array<{
  icon: LucideIcon;
  title: MessageKey;
  body: MessageKey;
}> = [
  {
    icon: Fingerprint,
    title: "home.everywhereTitle",
    body: "home.everywhereBody",
  },
  {
    icon: LayoutGrid,
    title: "home.appsTitle",
    body: "home.appsBody",
  },
  {
    icon: ShieldCheck,
    title: "home.controlTitle",
    body: "home.controlBody",
  },
];

const PREVIEW_ROWS = ["details", "security", "apps"] as const;

const APP_NAME = "Accounts";
const SAMPLE = { name: "Shikanime Deva", email: "william@shikanime.studio" };

function AccountPreview() {
  const t = useWords();
  return (
    <Card padding={0} width="100%" xstyle={styles.clip}>
      <div className="grid sm:grid-cols-[150px_minmax(0,1fr)]">
        <div className="border-border hidden flex-col gap-1 border-r p-4 sm:flex">
          <div className="mb-3 flex items-center gap-2">
            <StudioMark size={24} />
            <Text size="sm" weight="semibold">
              {APP_NAME}
            </Text>
          </div>
          <span className="nav-current px-2.5 py-2 text-xs font-semibold">
            {t("profiles")}
          </span>
          <span className="text-secondary px-2.5 py-2 text-xs">
            {t("security")}
          </span>
          <span className="text-secondary px-2.5 py-2 text-xs">
            {t("apps")}
          </span>
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-3 px-4 py-4">
            <Avatar name={SAMPLE.name} size="md" />
            <div className="flex min-w-0 flex-col">
              <Text size="sm" weight="semibold">
                {SAMPLE.name}
              </Text>
              <Text size="sm" color="secondary" maxLines={1}>
                {SAMPLE.email}
              </Text>
            </div>
          </div>
          <Divider />
          <ul className="flex flex-col">
            {PREVIEW_ROWS.map((row) => (
              <li
                key={row}
                className="border-border flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0"
              >
                <Text size="sm" xstyle={styles.grow}>
                  {t(row)}
                </Text>
                <ChevronRight
                  size={15}
                  aria-hidden
                  className="text-secondary/50"
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function HomePage() {
  const t = useWords();
  const navigate = useNavigate();
  return (
    <div className="pb-20">
      <OneTapPrompt
        accountsSite={SITE}
        app="accounts"
        onSignedIn={() => navigate({ to: "/settings" })}
      />
      <StudioHero>
        <h1 className="studio-display">{t("home.title")}</h1>
        <Text size="lg" textWrap="balance" xstyle={styles.lead}>
          {t("home.lead")}
        </Text>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button
            href="/login"
            label={t("home.continue")}
            variant="primary"
            size="lg"
          />
          <Button
            href="https://shikanime.studio"
            label={t("home.studio")}
            variant="secondary"
            size="lg"
          />
        </div>
      </StudioHero>

      <div className="studio-shell grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <AccountPreview />
        <ul className="flex flex-col gap-5">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="flex items-start gap-3.5">
              <span className="border-border text-primary border flex size-9 shrink-0 items-center justify-center">
                <feature.icon size={17} aria-hidden />
              </span>
              <div className="flex flex-col gap-1">
                <Text weight="semibold">{t(feature.title)}</Text>
                <Text size="sm" color="secondary">
                  {t(feature.body)}
                </Text>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
