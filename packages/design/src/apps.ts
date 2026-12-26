export interface StudioApp {
  name: string;
  /** What it is for, in a word or two. */
  purpose: string;
  href: string;
}

/** Where the studio itself lives. */
export const studioSite: StudioApp = {
  name: "Shikanime Studio",
  purpose: "The studio",
  href: "https://shikanime.studio",
};

/** Every app that is online, in the order each of them lists the others. */
export const studioApps = [
  {
    name: "Fade",
    purpose: "Photo editing",
    href: "https://fade.shikanime.studio",
  },
  {
    name: "Hikari",
    purpose: "Photoshoots",
    href: "https://hikari.shikanime.studio",
  },
  {
    name: "Reiya",
    purpose: "Merch and artists",
    href: "https://reiya.shikanime.studio",
  },
  {
    name: "Transfert",
    purpose: "Sending files",
    href: "https://transfert.shikanime.studio",
  },
  {
    name: "Accounts",
    purpose: "Your account",
    href: "https://accounts.shikanime.studio",
  },
  {
    name: "Docs",
    purpose: "How it works",
    href: "https://docs.shikanime.studio",
  },
] as const satisfies readonly StudioApp[];
