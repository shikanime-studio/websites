import type { ReactNode } from "react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";

/** A small window over the folder. What is in it starts anew each time. */
export function FilesWindow({
  title,
  isOpen,
  onClose,
  children,
}: {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const change = (isNowOpen: boolean) => (isNowOpen ? null : onClose());
  return (
    <Dialog isOpen={isOpen} onOpenChange={change}>
      <Layout
        content={<LayoutContent>{isOpen ? children : null}</LayoutContent>}
        header={<DialogHeader onOpenChange={change} title={title} />}
      />
    </Dialog>
  );
}
