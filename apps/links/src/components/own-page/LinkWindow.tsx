import type { PageLinkType } from "@shikanime-studio/links-sdk/contract";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { NewLink } from "../../lib/links/search";
import { LinkForm } from "./LinkForm";

/** The window to add a link or to change one, as the address says. */
export function LinkWindow({ links }: { links: readonly PageLinkType[] }) {
  const t = useWords();
  const [shown, show] = useWindowInAddress("link");
  const link = links.find(({ id }) => id === shown);
  const isNew = shown === NewLink;
  const isOpen = isNew || link !== undefined;
  const title = t(link ? "link.edit" : "link.add");
  const close = () => show(null);
  const change = (isNowOpen: boolean) => (isNowOpen ? null : close());
  const before = link ?? { name: "", url: "" };
  return (
    <Dialog
      aria-label={title}
      isOpen={isOpen}
      onOpenChange={change}
      width={440}
    >
      {isOpen ? (
        <Layout
          content={
            <LayoutContent>
              <LinkForm
                before={before}
                id={link?.id ?? null}
                key={shown}
                onDone={close}
              />
            </LayoutContent>
          }
          header={<DialogHeader onOpenChange={change} title={title} />}
        />
      ) : null}
    </Dialog>
  );
}
