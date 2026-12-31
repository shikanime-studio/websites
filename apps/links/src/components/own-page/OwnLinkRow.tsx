import type { PageLinkType } from "@shikanime-studio/links-sdk/contract";
import type { LinkPlace } from "../../hooks/useLinkMenu";
import { Link } from "@astryxdesign/core/Link";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { StudioContextMenu, StudioLeaving } from "@shikanime-studio/design";
import { useLinkMenu } from "../../hooks/useLinkMenu";
import { useSortieDate } from "../../hooks/useSortieDate";
import { useWords } from "../../i18n/messages";
import { iconOf } from "../../lib/links/service-of";
import { LinkIcon } from "../profile/LinkIcon";

/** One link of one's own page, with all that can be done with it. */
export function OwnLinkRow({
  link: { id, name, url, sortie },
  ...place
}: {
  link: PageLinkType;
  onEdit: () => void;
  onRemove: () => void;
} & LinkPlace) {
  const t = useWords();
  const dated = useSortieDate();
  const items = useLinkMenu(id, place);
  const more = t("link.more", { name });
  const day = sortie?.startsLocal ? dated(sortie.startsLocal) : null;
  const note = sortie?.state === "over" ? t("sortie.over") : day;
  return (
    <li className="bg-body min-w-0">
      <StudioContextMenu items={items} label={more}>
        <div className="flex items-center gap-4 py-3 pr-2 pl-5">
          <LinkIcon name={iconOf({ url, sortie })} />
          <div className="flex min-w-0 flex-1 flex-col wrap-anywhere">
            <Link className="py-1 font-medium" href={url}>
              {name}
              <StudioLeaving to={url} />
            </Link>
            <span className="text-sm text-secondary">
              {note ?? new URL(url).host}
            </span>
          </div>
          <MoreMenu items={items} label={more} variant="ghost" />
        </div>
      </StudioContextMenu>
    </li>
  );
}
