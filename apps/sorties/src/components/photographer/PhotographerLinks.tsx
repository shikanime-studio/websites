import type { PublicProfile } from "../../lib/types";
import { StudioLeaving } from "@shikanime-studio/design";

const WWW_PREFIX = /^www\./;

/** Where else to find them. */
export function PhotographerLinks({
  links,
}: {
  links: PublicProfile["links"];
}) {
  return links.length > 0 ? (
    <section className="mt-8 flex flex-col gap-2.5">
      {links.map((link) => (
        <a
          className="border-border bg-body hover:bg-[var(--color-background-muted)] focus-visible:ring-primary flex items-center justify-between gap-3 border px-5 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          href={link.url}
          key={link.url}
          rel="noopener noreferrer"
          target="_blank"
        >
          <span className="text-primary text-base font-semibold">
            {link.label}
          </span>
          <span className="text-secondary text-xs">
            {new URL(link.url).hostname.replace(WWW_PREFIX, "")}
            <StudioLeaving target="_blank" to={link.url} />
          </span>
        </a>
      ))}
    </section>
  ) : null;
}
