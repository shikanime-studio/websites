import { Button } from "@astryxdesign/core/Button";
import { StudioNotFound } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioNotFound body="The link may be wrong, or the sortie is gone.">
      <Button href="/sorties" label="Your sorties" variant="secondary" />
    </StudioNotFound>
  );
}
