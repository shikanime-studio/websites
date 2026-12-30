import { Button } from "@astryxdesign/core/Button";
import { StudioHero, StudioKicker } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioHero>
      <StudioKicker>Going out together</StudioKicker>
      <h1 className="studio-display">Plan it on one link</h1>
      <p className="studio-lede">A date, a place, and who comes.</p>
      <Button href="/login" label="Start" variant="primary" />
    </StudioHero>
  );
}
