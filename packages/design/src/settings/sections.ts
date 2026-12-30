import type { ReactNode } from "react";

interface Entry {
  /** Names it in the address: `/settings?section=drive`. */
  readonly id: string;
  readonly title: string;
  /** What is in it, in a few words, for the list. */
  readonly hint: string;
  /** A line drawing of 16 by 16. */
  readonly icon: ReactNode;
}

/** Settings of one subject, which open beside the list, or over it on a phone. */
export interface StudioSettingsSection extends Entry {
  /** A sentence or two under the title, for what the settings don't say. */
  readonly lede?: string;
  /** Most often `StudioSettingsRows`. */
  readonly content: ReactNode;
  /** The section that leads here, for one that the list leaves out. */
  readonly within?: string;
}

/** A page of its own, which the list leads straight to. */
export interface StudioSettingsWay extends Entry {
  readonly href: string;
}

export type StudioSettingsEntry = StudioSettingsSection | StudioSettingsWay;

/** Entries that belong together, under one name. */
export interface StudioSettingsList {
  readonly title: string;
  readonly entries: readonly StudioSettingsEntry[];
}

/** The name in the address of the section that is open. */
export const sectionInAddress = "section";

/**
 * The address of the settings with this section open, or with none. The rest of
 * the search stays, as it may hold where one was before.
 */
export function sectionAddress(
  pathname: string,
  search: string,
  section?: string,
): string {
  const params = new URLSearchParams(search);
  if (section === undefined) params.delete(sectionInAddress);
  else params.set(sectionInAddress, section);
  const rest = params.toString();
  return rest ? `${pathname}?${rest}` : pathname;
}

/** The section by this name, and none for a page or for what is not there. */
export function sectionNamed(
  lists: readonly StudioSettingsList[],
  id: unknown,
): StudioSettingsSection | undefined {
  return lists
    .flatMap(({ entries }) => entries)
    .filter((entry) => "content" in entry)
    .find((section) => section.id === id);
}
