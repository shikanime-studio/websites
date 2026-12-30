import { StudioPath } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioPath
      current="Portraits"
      levels={[
        { href: "/drive", label: "Drive" },
        { href: "/drive/summer", label: "Summer" },
      ]}
    />
  );
}
