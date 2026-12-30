import { StudioStatus } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex flex-wrap gap-6">
      <StudioStatus>Orders open</StudioStatus>
      <StudioStatus light="off">Delivered</StudioStatus>
      <StudioStatus light="running">Sharing your place</StudioStatus>
    </div>
  );
}
