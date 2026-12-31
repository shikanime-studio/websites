import type { Service } from "../../lib/service-marks";
import { StudioMark, StudioPicture } from "@shikanime-studio/design";
import { Globe } from "lucide-react";
import avatar from "../../assets/avatar.webp";
import { serviceMarks } from "../../lib/service-marks";

/** The mark of a service, the studio's own, someone's face, or any site. */
export type LinkIconName = Service | "face" | "sortie" | "studio" | "web";

const Size = 20;

/** What a link leads to, at a glance. The name beside it says the same. */
export function LinkIcon({ name }: { name: LinkIconName }) {
  switch (name) {
    case "face":
      return <StudioPicture alt="" height={Size} src={avatar} width={Size} />;
    case "studio":
      return <StudioMark size={Size} />;
    case "sortie":
      return <StudioMark app="Sorties" size={Size} />;
    case "web":
      return <Globe aria-hidden="true" className="shrink-0" size={Size} />;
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
