import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";

export default function Example() {
  return (
    <div className="flex flex-col gap-6">
      <EmptyState
        actions={<Button label="Clear the search" variant="secondary" />}
        description="Try other words, or clear the search."
        headingLevel={2}
        title="Nothing matches"
      />
      <Banner
        description="The server did not answer."
        endContent={<Button label="Try again" size="sm" variant="secondary" />}
        status="error"
        title="Your sorties can't be read"
      />
    </div>
  );
}
