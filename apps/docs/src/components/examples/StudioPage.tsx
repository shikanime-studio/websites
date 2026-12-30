import { Button } from "@astryxdesign/core/Button";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
  StudioPanel,
} from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioFrame
      header={
        <StudioHeader
          brand={{ name: "Reiya", href: "/", active: true }}
          settings="/settings"
        />
      }
    >
      <PageShell>
        <StudioPageHeader
          actions={<Button label="Find artists" variant="primary" />}
          kicker="Your list"
          lede="The artists you keep coming back to."
          title="Following"
        />
        <StudioPanel label="New this week">
          Two artists have new merch.
        </StudioPanel>
      </PageShell>
    </StudioFrame>
  );
}
