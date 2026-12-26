import type { ReactNode } from "react";
import {
  Button,
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core";
import {
  PageShell,
  StudioFooter,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { ArrowLeft, Monitor, Moon, Sun } from "lucide-react";
import { useIsWide } from "../hooks/useIsPhone";
import { useTheme } from "../hooks/useTheme";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";
import { AccountMenu } from "./AccountMenu";
import { AssistantSettings } from "./AssistantSettings";
import { DriveSettings } from "./DriveSettings";

/** What holds for all photos. The open ones stay open behind this page. */
export function SettingsPage({ back }: { back: string }) {
  const isWide = useIsWide();
  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={
            <Button
              href={back}
              icon={<ArrowLeft className="h-4 w-4" />}
              isIconOnly={!isWide}
              label="Back to photos"
              size="sm"
              variant="secondary"
            />
          }
          brand={{ name: "Fade", href: back }}
          links={Workspaces.map((id) => ({
            href: `/?workspace=${id}`,
            label: WorkspaceLabels[id],
          }))}
          renderLink={(props) => <RouterLink {...props} />}
          user={<AccountMenu />}
        />
      }
      footer={<StudioFooter current="Fade" />}
    >
      <PageShell>
        <StudioPageHeader title="Settings" />
        <div className="flex max-w-2xl flex-col gap-8">
          <Group title="Appearance">
            <ThemeSetting />
          </Group>
          <Group title="Drive">
            <DriveSettings />
          </Group>
          <Group title="Assistant">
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
  const { theme, setTheme } = useTheme();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <span className="font-medium">Theme</span>
        <p className="text-secondary mt-0.5 text-xs opacity-80">
          Light, dark, or the same as your device
        </p>
      </div>

      <SegmentedControl
        label="Theme"
        onChange={(value) =>
          setTheme(value === "light" || value === "dark" ? value : undefined)}
        value={theme ?? "system"}
      >
        <SegmentedControlItem
          icon={<Monitor className="h-4 w-4" />}
          label="System"
          value="system"
        />
        <SegmentedControlItem
          icon={<Sun className="h-4 w-4" />}
          label="Light"
          value="light"
        />
        <SegmentedControlItem
          icon={<Moon className="h-4 w-4" />}
          label="Dark"
          value="dark"
        />
      </SegmentedControl>
    </div>
  );
}
