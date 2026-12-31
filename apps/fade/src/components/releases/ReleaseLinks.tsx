import type { ReleaseLink } from "../../lib/releases/releases";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { StudioLeaving } from "@shikanime-studio/design";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { useReleaseWords } from "../../hooks/releases/useReleaseWords";
import { useWords } from "../../i18n/messages";

const Protocol = /^https?:\/\//;

/** The links that a release was sent with, for as long as they work. */
export function ReleaseLinks({ links }: { links: readonly ReleaseLink[] }) {
  const t = useWords();
  if (links.length === 0) {
    return <Text type="supporting">{t("release.noLinkHint")}</Text>;
  }
  return (
    <ul
      aria-label={t("release.links")}
      className="m-0 flex list-none flex-col gap-2 p-0"
    >
      {links.map((link) => (
        <OpenLink key={link.id} link={link} />
      ))}
    </ul>
  );
}

function OpenLink({ link }: { link: ReleaseLink }) {
  const t = useWords();
  const words = useReleaseWords();
  const { state, copy } = useCopy();
  const { url } = link;
  return (
    <li className="flex items-center gap-2">
      <a
        className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"
        href={url}
        rel="noreferrer"
        target="_blank"
      >
        <span className="flex max-w-full items-center text-sm">
          <span className="truncate">{url.replace(Protocol, "")}</span>
          <StudioLeaving target="_blank" to={url} />
        </span>
        <span className="text-secondary text-xs">{words.until(link)}</span>
      </a>
      <Button
        label={t(`release.copy.${state}`)}
        onClick={() => copy(url)}
        variant="secondary"
      />
    </li>
  );
}
