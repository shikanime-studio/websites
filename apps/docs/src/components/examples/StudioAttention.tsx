import { Button } from "@astryxdesign/core/Button";
import { StudioAttention } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioAttention
      troubles={[
        {
          id: "connection",
          what: "No connection.",
          help: "You see what this device kept.",
        },
        {
          id: "change",
          what: "Rename the album",
          help: "The server refused this change.",
          actions: <Button label="Try again" size="sm" variant="secondary" />,
        },
      ]}
    />
  );
}
