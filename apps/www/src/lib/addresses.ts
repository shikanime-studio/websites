import { studioSite } from "@shikanime-studio/design/apps";
import { writtenSite } from "@shikanime-studio/foundation/written-site";
import { pages } from "../data/pages";

/** All that is written of the site, in every language. */
export const studio = writtenSite(studioSite.href, pages);
