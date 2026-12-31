import type { PageLinkType } from "@shikanime-studio/links-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { NewLink } from "../../lib/links/search";
import { OwnLinkRow } from "./OwnLinkRow";
import { RemoveLink } from "./RemoveLink";

/** Every link of the page, and the way to add one. */
export function OwnLinks({ links }: { links: readonly PageLinkType[] }) {
  const t = useWords();
  const [, open] = useWindowInAddress("link");
  const [removed, setRemoved] = useState<PageLinkType | null>(null);
  const onlineOnly = useOnlineOnly();
  return (
    <section aria-label={t("own.links")} className="flex flex-col gap-4">
      {links.length === 0 ? (
        <p className="text-secondary">{t("own.none")}</p>
      ) : (
        <ul className="studio-grid grid-cols-1">
          {links.map((link, index) => (
            <OwnLinkRow
              isFirst={index === 0}
              isLast={index === links.length - 1}
              key={link.id}
              link={link}
              onEdit={() => open(link.id)}
              onRemove={() => setRemoved(link)}
            />
          ))}
        </ul>
      )}
      <Button
        label={t("link.add")}
        onClick={() => open(NewLink)}
        variant="primary"
        width="100%"
        {...onlineOnly}
      />
      <RemoveLink link={removed} onDone={() => setRemoved(null)} />
    </section>
  );
}
