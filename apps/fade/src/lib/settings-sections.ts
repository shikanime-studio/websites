import type { OpenList } from "@shikanime-studio/plugins";
import type { ReactNode } from "react";
import type { MessageKey } from "../i18n/messages";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** A part of the settings page, below those that all apps have. */
export interface SettingsSection {
  readonly id: string;
  readonly title: MessageKey;
  /** Lower ones are above higher ones. */
  readonly order: number;
  /** `search` keeps where one was in the address of another page. */
  readonly render: (search: string) => ReactNode;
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
