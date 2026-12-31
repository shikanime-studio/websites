import type { Service } from "../../lib/service-marks";
import { StudioMark, StudioPicture } from "@shikanime-studio/design";
import avatar from "../../assets/avatar.webp";
import { serviceMarks } from "../../lib/service-marks";

/** The mark of a service, the studio's own, or someone's face. */
export type LinkIconName = Service | "face" | "studio";

const Size = 20;

/** What a link leads to, at a glance. The name beside it says the same. */
export function LinkIcon({ name }: { name: LinkIconName }) {
  switch (name) {
    case "face":
      return <StudioPicture alt="" height={Size} src={avatar} width={Size} />;
    case "studio":
      return <StudioMark size={Size} />;
    default:
      return (
        <svg
          aria-hidden="true"
          className="shrink-0"
          fill="currentColor"
          height={Size}
          viewBox="0 0 24 24"
          width={Size}
        >
          <path d={serviceMarks[name]} />
        </svg>
      );
  }
}
