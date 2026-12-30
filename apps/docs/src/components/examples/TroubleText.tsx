import { Button } from "@astryxdesign/core/Button";
import { TroubleText } from "@shikanime-studio/design";

export default function Example() {
  return (
    <TroubleText
      what="Edits were not read"
      help="They may not show on the photo. Reload the page to read them again."
      actions={
        <Button
          label="Reload the page"
          onClick={() => undefined}
          size="sm"
          variant="secondary"
        />
      }
    />
  );
}
