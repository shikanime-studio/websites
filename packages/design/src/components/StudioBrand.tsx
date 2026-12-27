import { StudioMark } from "./StudioMark";

const STUDIO = "Shikanime";

/** The studio's logo and the name of an app: `SHIKANIME // FADE`. */
export function StudioBrand({ name }: { name: string }) {
  return (
    <>
      <StudioMark size={24} />
      <StudioName name={name} />
    </>
  );
}

/** The part before the slashes is for the eye only: the app is "Fade". */
export function StudioName({ name }: { name: string }) {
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
