import type { ReactNode } from "react";
import { MediaTheme } from "@astryxdesign/core/theme";

/**
 * The orange opening of a front page, like the site's. Astryx components in it
 * take the colours that read on a light surface, in dark mode too.
 */
export function StudioHero({ children }: { children: ReactNode }) {
  return (
    <section className="studio-hero">
      <MediaTheme mode="light">
        <div className="studio-shell studio-hero__inner">{children}</div>
      </MediaTheme>
    </section>
  );
}
