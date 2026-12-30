import { Button } from "@astryxdesign/core/Button";
import { StudioPanel, StudioStatus } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioPanel aside={<StudioStatus>Open</StudioStatus>} label="Photos">
      <p>Everyone with the link can add photos until Sunday.</p>
      <div>
        <Button label="Add photos" variant="primary" />
      </div>
    </StudioPanel>
  );
}
