import { StudioSteps } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioSteps
      label="Progress of the shoot"
      steps={[
        { key: "requested", label: "Requested", state: "done" },
        { key: "planned", label: "Planned", state: "current" },
        { key: "shot", label: "Shot", state: "upcoming" },
        { key: "delivered", label: "Delivered", state: "upcoming" },
      ]}
    />
  );
}
