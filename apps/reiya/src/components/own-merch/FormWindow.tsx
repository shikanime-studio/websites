import type { ReactNode } from "react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";

/** A window over the page with a form in it, which is new each time it opens. */
export function FormWindow({
  children,
  isOpen,
  onClose,
  title,
}: {
  children: ReactNode;
  isOpen: boolean;
  onClose: () => void;
  title: string;
}) {
  const change = (isNowOpen: boolean) => (isNowOpen ? null : onClose());
  return (
    <Dialog
      aria-label={title}
      isOpen={isOpen}
      onOpenChange={change}
      purpose="form"
      width={480}
    >
      {isOpen ? (
        <Layout
          content={<LayoutContent>{children}</LayoutContent>}
          header={<DialogHeader onOpenChange={change} title={title} />}
        />
      ) : null}
    </Dialog>
  );
}
