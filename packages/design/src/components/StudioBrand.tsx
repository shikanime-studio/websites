import { StudioMark } from "./StudioMark";

const STUDIO = "Shikanime";

/**
 * The studio's logo and the name of an app: `SHIKANIME // FADE`. The part
 * before the slashes is for the eye only, so the link is still called "Fade".
 * A `live` brand ends on the pulsing light, like a full stop.
 */
export function StudioBrand({
  name,
  live = false,
}: {
  name: string;
  live?: boolean;
}) {
  return (
    <>
      <StudioMark size={24} />
      <span>
        {name.startsWith(STUDIO) ? null : (
          <span aria-hidden="true" className="studio-brand__studio">
            {`${STUDIO} // `}
          </span>
        )}
        {name}
      </span>
      {live ? <span className="studio-led studio-led--pulse" /> : null}
    </>
  );
}
