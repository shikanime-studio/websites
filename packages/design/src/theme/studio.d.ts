import type { IconRegistry } from "@astryxdesign/core/Icon";
import type { DefinedTheme } from "@astryxdesign/core/theme";

/** The types of the built `studio.js`, for the apps. Kept by hand. */
export declare const neutralIconRegistry: IconRegistry;
export declare const studioTheme: DefinedTheme;

declare module "@astryxdesign/core/Badge" {
  /** The badges that the theme adds to Astryx's own. */
  interface BadgeVariantMap {
    gray: true;
  }
}
