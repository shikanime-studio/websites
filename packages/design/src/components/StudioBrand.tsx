import type { ReactNode } from "react";

const STUDIO = "Shikanime";

/**
 * The name of an app as the studio writes it: `SHIKANIME // FADE`. The part
 * before the slashes is for the eye only, so the link is still called "Fade".
 */
export function StudioBrand({ name, mark }: { name: string; mark: ReactNode }) {
  return (
    <>
      {mark}
      <span>
        {name.startsWith(STUDIO) ? null : (
          <span aria-hidden="true" className="studio-brand__studio">
            {`${STUDIO} // `}
          </span>
        )}
        {name}
      </span>
    </>
  );
}
