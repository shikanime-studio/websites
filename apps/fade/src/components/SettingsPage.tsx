import type { ReactNode } from "react";
import {
  Avatar,
  Button,
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core";
import { useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioFooter,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { ArrowLeft, LogIn, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import {
  signInWithStudio,
  signOutOfStudio,
  studioInitials,
  studioSessionAtom,
} from "../lib/studio";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";
import { AssistantSettings } from "./AssistantSettings";
import { DriveSettings } from "./DriveSettings";

/** What holds for all photos. The open ones stay open behind this page. */
export function SettingsPage({ back }: { back: string }) {
  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={
            <Button
              href={back}
              icon={<ArrowLeft className="h-4 w-4" />}
              label="Back to photos"
              size="sm"
              variant="secondary"
            />
          }
          brand={{ name: "Fade", href: back }}
          density="compact"
          links={Workspaces.map((id) => ({
            href: `/?workspace=${id}`,
            label: WorkspaceLabels[id],
          }))}
          renderLink={(props) => <RouterLink {...props} />}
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
          <Group title="Studio account">
            <AccountSetting />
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
    <div className="flex items-center justify-between">
      <div>
        <span className="font-medium">Theme</span>
        <p className="text-secondary mt-0.5 text-xs opacity-80">
          Switch between light and dark mode
        </p>
      </div>

      <div className="flex items-center gap-2">
        <SegmentedControl
          label="Theme"
          value={theme ?? ""}
          onChange={(value) => {
            if (value === "light" || value === "dark") {
              setTheme(value);
            } else {
              setTheme(undefined);
            }
          }}
        >
          <SegmentedControlItem
            value="light"
            label="Light"
            icon={<Sun className="h-4 w-4" />}
          />
          <SegmentedControlItem
            value="dark"
            label="Dark"
            icon={<Moon className="h-4 w-4" />}
          />
        </SegmentedControl>

        {theme && (
          <Button
            variant="ghost"
            size="sm"
            label="Reset to system default"
            icon={<Monitor className="h-4 w-4" />}
            onClick={() => {
              setTheme(undefined);
            }}
          />
        )}
      </div>
    </div>
  );
}

function AccountSetting() {
  const studioUser = getOrElse(useAtomValue(studioSessionAtom), () => null);
  return studioUser ? (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar
          name={studioInitials(studioUser)}
          size="md"
          src={studioUser.image ?? ""}
        />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">
            {studioUser.name}
          </span>
          <span className="text-secondary truncate text-xs opacity-80">
            {studioUser.email}
          </span>
        </div>
      </div>
      <Button
        icon={<LogOut className="h-4 w-4" />}
        label="Sign out"
        onClick={() => {
          void signOutOfStudio();
        }}
        size="sm"
        variant="ghost"
      />
    </div>
  ) : (
    <div className="flex items-center justify-between gap-4">
      <div>
        <span className="font-medium">Not signed in</span>
        <p className="text-secondary mt-0.5 text-xs opacity-80">
          Sign in with your Shikanime Studio account. It uploads no
          photos.
        </p>
      </div>
      <Button
        icon={<LogIn className="h-4 w-4" />}
        label="Sign in"
        onClick={signInWithStudio}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
