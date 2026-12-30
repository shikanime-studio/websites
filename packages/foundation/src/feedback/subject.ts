import type { SiteName } from "@shikanime-studio/sdk/site";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { studioSite } from "@shikanime-studio/design";

/** What feedback is about, by name. That on Support is on the whole studio. */
export const subjectOf = (app: SiteName): string =>
  app === "support" ? studioSite.name : oneTapApps[app];
