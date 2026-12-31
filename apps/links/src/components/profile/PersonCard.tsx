import type { PublicPageType } from "@shikanime-studio/links-sdk/contract";
import { StudioAvatar } from "@shikanime-studio/design";
import { useSortieDate } from "../../hooks/useSortieDate";
import { iconOf } from "../../lib/links/service-of";
import { Handle } from "./Handle";
import { LinkList } from "./LinkList";

/** What anyone can write must not lend the studio's name to a site. */
const Foreign = "nofollow ugc noopener";

/** Someone's own page, as everyone sees it. */
export function PersonCard({
  page: { handle, name, picture, about, links },
}: {
  page: PublicPageType;
}) {
  const dated = useSortieDate();
  return (
    <>
      <div className="flex items-center gap-5">
        <StudioAvatar name={name} size="lg" src={picture} />
        <div className="@container min-w-0 flex-1">
          <Handle handle={handle} />
          <p className="mt-2 text-secondary wrap-anywhere">{about || name}</p>
        </div>
      </div>
      <LinkList
        links={links.map(({ name, url, sortie }) => ({
          ...{ name, href: url, rel: Foreign },
          icon: iconOf({ url, sortie }),
          note: sortie?.startsLocal ? dated(sortie.startsLocal) : undefined,
        }))}
      />
    </>
  );
}
