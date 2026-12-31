import { StudioLeavingLink } from "@shikanime-studio/design";

export default function Example() {
  return (
    <p className="pt-10 text-sm">
      The names of places are from{" "}
      <StudioLeavingLink href="https://www.openstreetmap.org/copyright">
        OpenStreetMap
      </StudioLeavingLink>
      .
    </p>
  );
}
