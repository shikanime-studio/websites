import { StudioTabs } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioTabs
      defaultTab="merch"
      tabs={[
        { value: "merch", label: "Merch", content: "What artists sell." },
        { value: "events", label: "Events", content: "Where they sell it." },
        { value: "artists", label: "Artists", content: "Who they are." },
      ]}
    />
  );
}
