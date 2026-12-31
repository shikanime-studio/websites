import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { MessageKey } from "../i18n/messages";
import type { Service } from "./service-marks";

export interface ProfileLink {
  /** Whose mark stands before the name. */
  readonly service: Service;
  readonly name: string;
  readonly href: string;
}

export interface Profile {
  /** The title of the page. */
  readonly name: string;
  /** In parts that stay together, for a language that writes no spaces. */
  readonly motto: readonly string[];
  /** The language the motto is written in, whatever that of the page. */
  readonly mottoLanguage: Language;
  /** What they do, for who finds the page elsewhere. The motto without it. */
  readonly job?: Extract<MessageKey, "job">;
  readonly links: readonly ProfileLink[];
}

/**
 * The pages that are written here, by their handle, which is their address.
 * Whoever has the handle in Accounts and makes a page takes the place of it.
 */
const profiles = {
  shikanime: {
    name: "Shikanime",
    motto: ["もう一度", "人生を", "楽しくしましょう！"],
    mottoLanguage: "ja",
    links: [
      {
        service: "instagram",
        name: "Instagram",
        href: "https://instagram.com/shikanime",
      },
      {
        service: "myanimelist",
        name: "MyAnimeList",
        href: "https://myanimelist.net/profile/freakyshika",
      },
      { service: "x", name: "X", href: "https://x.com/shikanimedeva" },
    ],
  },
  "william.phetsinorath": {
    name: "William Phetsinorath",
    motto: ["There's nothing as beautiful as the unknown."],
    mottoLanguage: "en",
    job: "job",
    links: [
      {
        service: "linkedin",
        name: "LinkedIn",
        href: "https://www.linkedin.com/in/williamphetsinorath",
      },
      {
        service: "github",
        name: "GitHub",
        href: "https://github.com/shikanime",
      },
      { service: "medium", name: "Blog", href: "https://shikanime.medium.com" },
    ],
  },
} as const satisfies Record<string, Profile>;

const byHandle: ReadonlyMap<string, Profile> = new Map(
  Object.entries(profiles),
);

export const handles: readonly string[] = [...byHandle.keys()];

export const profileOf = (handle: string): Profile | undefined =>
  byHandle.get(handle);

/** The address of someone's page. */
export const pageOf = (handle: string): string => `/${handle}`;
