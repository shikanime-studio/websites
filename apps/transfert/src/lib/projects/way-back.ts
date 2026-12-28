import { FADE_SITE, SORTIES_SITE } from "../config";

/** The apps that send people here to let Transfert see their projects. */
const apps: ReadonlyMap<string, string> = new Map([
  [new URL(FADE_SITE).origin, "Fade"],
  [new URL(SORTIES_SITE).origin, "Sorties"],
]);

export interface WayBack {
  readonly app: string;
  readonly href: string;
}

/**
 * The page that someone came from, or null. Only the studio's own apps: a link
 * could name any other site, and it would look as if we led there.
 */
export function wayBack(from: string | undefined): WayBack | null {
  if (from === undefined || !URL.canParse(from)) return null;
  const { origin, href } = new URL(from);
  const app = apps.get(origin);
  return app === undefined ? null : { app, href };
}
