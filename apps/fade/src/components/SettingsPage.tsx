import type { ReactNode } from "react";
import {
  Button,
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { ArrowLeft, Monitor, Moon, Sun } from "lucide-react";
import { useIsWide } from "../hooks/useIsPhone";
import { useTheme } from "../hooks/useTheme";
import { useWords } from "../i18n/messages";
import { AccountMenu } from "./AccountMenu";
import { AssistantSettings } from "./assistant/AssistantSettings";
import { DriveSettings } from "./drive/DriveSettings";
import { PluginSettings } from "./plugins/PluginSettings";
import { usePlaceLinks } from "./workspace/place-links";

/** What holds for all photos. The open ones stay open behind this page. */
export function SettingsPage({ back }: { back: string }) {
  const t = useWords();
  const isWide = useIsWide();
  const links = usePlaceLinks();
  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={
            <Button
              href={back}
              icon={<ArrowLeft className="h-4 w-4" />}
              isIconOnly={!isWide}
              label={t("fade.back")}
              size="sm"
              variant="secondary"
            />
          }
          brand={{ name: "Fade", href: back }}
          language={<StudioLanguagePicker />}
          links={links}
          renderLink={(props) => <RouterLink {...props} />}
          user={<AccountMenu />}
        />
      }
    >
      <PageShell>
        <StudioPageHeader title={t("fade.settings")} />
        <div className="flex max-w-2xl flex-col gap-8">
          <Group title={t("settings.appearance")}>
            <ThemeSetting />
          </Group>
          <Group title={t("plugins")}>
            <PluginSettings />
          </Group>
          <Group title={t("drive")}>
            <DriveSettings />
          </Group>
          <Group title={t("assistant")}>
            <AssistantSettings />
          </Group>
        </div>
      </PageShell>
    </StudioFrame>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="studio-label border-border mb-3 border-b pb-2">{title}</h2>
      {children}
    </section>
  );
}

function ThemeSetting() {
  const t = useWords();
  const { theme, setTheme } = useTheme();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <span className="font-medium">{t("settings.theme")}</span>
        <p className="text-secondary mt-0.5 text-xs opacity-80">
          {t("settings.themeHint")}
        </p>
      </div>

      <SegmentedControl
        label={t("settings.theme")}
        onChange={(value) =>
          setTheme(value === "light" || value === "dark" ? value : undefined)
        }
        value={theme ?? "system"}
      >
        <SegmentedControlItem
          icon={<Monitor className="h-4 w-4" />}
          label={t("settings.system")}
          value="system"
        />
        <SegmentedControlItem
          icon={<Sun className="h-4 w-4" />}
          label={t("settings.light")}
          value="light"
        />
        <SegmentedControlItem
          icon={<Moon className="h-4 w-4" />}
          label={t("settings.dark")}
          value="dark"
        />
      </SegmentedControl>
    </div>
  );
}
