import { Button } from "@astryxdesign/core/Button";
import { BellIcon, StudioPanel, StudioStatus } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioPanel
      aside={<StudioStatus>Off</StudioStatus>}
      icon={<BellIcon />}
      label="News"
    >
      <p>Tell me when someone adds photos.</p>
      <div>
        <Button label="Turn on" variant="primary" />
      </div>
    </StudioPanel>
  );
}
