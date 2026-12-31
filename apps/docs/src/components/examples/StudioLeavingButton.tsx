import { StudioLeavingButton } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-10">
      <StudioLeavingButton
        href="https://fade.shikanime.studio"
        label="Edit in Fade"
        variant="primary"
      />
      <StudioLeavingButton
        href="https://calendar.google.com"
        label="Open the event"
        target="_blank"
        variant="secondary"
      />
    </div>
  );
}
