const STUDIO = "Shikanime";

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
