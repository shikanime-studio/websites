import { StudioPicture } from "@shikanime-studio/design";
import banner from "../../assets/studio-banner-2018.png";

/** The studio's banner from 2018 or before, in its own size. */
export default function StudioBanner() {
  return (
    <figure className="drawing">
      <StudioPicture
        alt="A small banner. On the left, the studio's logo of cubes, white on black. On the right, its name in Japanese on a yellow band, over Shikanime Studio in white."
        className="drawing__picture"
        height={60}
        src={banner}
        width={468}
      />
      <figcaption>The studio's banner, from 2018 or before.</figcaption>
    </figure>
  );
}
