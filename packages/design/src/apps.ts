export interface StudioApp {
  name: string;
  href: string;
}

/** Where the studio itself lives. */
export const studioSite = {
  name: "Shikanime Studio",
  href: "https://shikanime.studio",
} as const satisfies StudioApp;

/** Where to write to the studio in private. */
export const studioContact = "contact@shikanime.studio";

/**
 * The invitation to the studio's Discord server. It must never expire: apps
 * that were published keep it.
 */
export const studioDiscord = "https://discord.gg/sje8sdJg9e";

/**
 * Every app that is online, in the order each of them lists the others. What
 * each is for is in `i18n/studio-words.ts`, in every language.
 */
export const studioApps = [
  {
    name: "Fade",
    href: "https://fade.shikanime.studio",
  },
  {
    name: "Sorties",
    href: "https://sorties.shikanime.studio",
  },
  {
    name: "Reiya",
    href: "https://reiya.shikanime.studio",
  },
  {
    name: "Transfert",
    href: "https://transfert.shikanime.studio",
  },
  {
    name: "Boites",
    href: "https://boites.shikanime.studio",
  },
  {
    name: "Links",
    href: "https://links.shikanime.studio",
  },
  {
    name: "Accounts",
    href: "https://accounts.shikanime.studio",
  },
  {
    name: "Docs",
    href: "https://docs.shikanime.studio",
  },
] as const satisfies readonly StudioApp[];
