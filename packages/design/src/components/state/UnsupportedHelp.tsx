import { Link } from "@astryxdesign/core/Link";

/** The words of every sign for what a browser or a device can't do. */
export interface UnsupportedProps {
  /** Names the words, for the `aria-describedby` of the greyed key. */
  id?: string | undefined;
  /** What doesn't work, as a sentence: "Photos can't be exported." */
  what: string;
  /** Why, and then what helps, such as another browser. */
  help: string;
  /** Where to read more, such as the list of what works. */
  link?: { href: string; label: string } | undefined;
}

/** Why something doesn't work here, what helps, and where to read more. */
export function UnsupportedHelp({
  help,
  link,
}: Pick<UnsupportedProps, "help" | "link">) {
  return (
    <span className="studio-unsupported__help">
      {help}
      {link ? (
        <Link color="inherit" hasUnderline href={link.href} size="sm">
          {link.label}
        </Link>
      ) : null}
    </span>
  );
}
