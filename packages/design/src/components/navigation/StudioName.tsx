import { studioSite } from "../../apps";

const STUDIO = "Shikanime";

/** The part with the slashes is for the eye only: the app is "Fade". */
export function StudioName({ name }: { name: string }) {
  if (name === studioSite.name)
    return (
      <span>
        {`${STUDIO} `}
        <span aria-hidden="true" className="studio-brand__studio">
          {`// ${name.slice(STUDIO.length).trim()}`}
        </span>
      </span>
    );
  return (
    <span>
      {name.startsWith(STUDIO) ? null : (
        <span aria-hidden="true" className="studio-brand__studio">
          {`${STUDIO} // `}
        </span>
      )}
      {name}
    </span>
  );
}
