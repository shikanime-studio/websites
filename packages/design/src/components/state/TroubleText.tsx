import type { ReactNode } from "react";
import { Link } from "@astryxdesign/core/Link";
import { StudioLeaving } from "../navigation/StudioLeaving";

/** What is wrong, in the words of whoever is in front of it. */
export interface TroubleWords {
  /** What doesn't work, as a sentence: "Edits can't be shown." */
  what: string;
  /** Why, and then what helps, such as another browser. */
  help?: string;
  /** Where to read more. */
  link?: { href: string; label: string } | undefined;
  /** What puts it right at once: small keys of Astryx. */
  actions?: ReactNode;
}

/** The same words wherever something wrong is told. */
export function TroubleText({ what, help, link, actions }: TroubleWords) {
  return (
    <div className="studio-trouble">
      <p className="studio-trouble__what">{what}</p>
      {help === undefined ? null : (
        <p className="studio-trouble__help">{help}</p>
      )}
      {link ? (
        <Link color="inherit" hasUnderline href={link.href} size="sm">
          {link.label}
          <StudioLeaving to={link.href} />
        </Link>
      ) : null}
      {actions ? (
        <div className="studio-trouble__actions">{actions}</div>
      ) : null}
    </div>
  );
}
