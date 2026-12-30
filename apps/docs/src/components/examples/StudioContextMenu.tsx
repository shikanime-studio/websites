import { StudioContextMenu, StudioPanel } from "@shikanime-studio/design";
import { useState } from "react";

export default function Example() {
  const [chosen, setChosen] = useState("Right-click here");
  return (
    <StudioContextMenu
      label="More for the album"
      items={["Open", "Rename", "Delete"].map((label) => ({
        label,
        onClick: () => setChosen(label),
      }))}
    >
      <StudioPanel label="Album">{chosen}</StudioPanel>
    </StudioContextMenu>
  );
}
