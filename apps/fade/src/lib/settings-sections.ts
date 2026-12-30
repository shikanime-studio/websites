import type { OpenList } from "@shikanime-studio/plugins";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { MessageKey } from "../i18n/messages";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** One entry in the list of the settings, below those that all apps have. */
export interface SettingsSection {
  readonly id: string;
  readonly title: MessageKey;
  /** What is in it, in a few words, for the list. */
  readonly hint: MessageKey;
  /** What there is to know before one sets something, under its title. */
  readonly lede?: MessageKey;
  /** The section that leads to it, for one that is not in the list. */
  readonly within?: string;
  readonly icon: LucideIcon;
  /** With Fade's own settings, or with the guide. */
  readonly group: "fade" | "help";
  /** Lower ones are above higher ones. */
  readonly order: number;
  /** The settings in it, or a page of its own that the list leads to. */
  readonly opens:
    | { readonly page: string }
    | { readonly render: () => ReactNode };
}

/** What plugins add their settings to. */
export class SettingsSectionList extends Context.Service<
  SettingsSectionList,
  OpenList.OpenList<SettingsSection>
>()("fade/SettingsSectionList") {}

export const settingsSectionPlugin = (
  section: SettingsSection,
): Plugin.Plugin =>
  Plugin.make({
    id: `fade.settings.${section.id}`,
    needs: [SettingsSectionList],
    start: Effect.gen(function* () {
      const list = yield* SettingsSectionList;
      yield* list.add(section);
    }),
  });

export const compareSettingsSections = (
  a: SettingsSection,
  b: SettingsSection,
): number => a.order - b.order;

/** Those that Fade comes with, put here by the page that shows them. */
export const ownSettingsSectionsAtom = keepAlive(
  make<readonly SettingsSection[]>([]),
);
