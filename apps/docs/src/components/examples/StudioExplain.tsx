import { StudioExplain } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="studio-label">Curve</h2>
      <StudioExplain
        label="About Curve"
        text={
          "Makes some tones lighter and others darker.\nPull the line up in the middle for a lighter photo."
        }
      />
    </div>
  );
}
