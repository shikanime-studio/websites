import { StudioFilePicker } from "@shikanime-studio/design";
import { useState } from "react";

export default function Example() {
  const [names, setNames] = useState<readonly string[]>([]);
  return (
    <>
      <StudioFilePicker
        label="Add files"
        onPick={(files) => setNames(files.map(({ name }) => name))}
        variant="primary"
      />
      <p aria-live="polite">{names.join(", ")}</p>
    </>
  );
}
