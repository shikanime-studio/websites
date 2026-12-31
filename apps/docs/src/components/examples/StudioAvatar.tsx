import { StudioAvatar } from "@shikanime-studio/design";
import banner from "../../assets/studio-banner-2018.png";

export default function Example() {
  return (
    <div className="flex gap-3">
      <StudioAvatar name="Reimu Hakurei" size="lg" src={banner} />
      <StudioAvatar name="Marisa Kirisame" size="lg" />
    </div>
  );
}
