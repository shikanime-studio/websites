import { StudioLeaving } from "@shikanime-studio/design";

const address = "https://reiya.shikanime.studio";

export default function Example() {
  return (
    <a className="studio-cell" href={address}>
      <span className="flex items-center justify-between">
        Reiya
        <StudioLeaving to={address} />
      </span>
      <span className="studio-label">Merch and artists</span>
    </a>
  );
}
