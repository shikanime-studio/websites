import type { ReactNode } from "react";
import type { modulesSearch } from "../../lib/address";
import { PageShell, StudioFrame, StudioPath } from "@shikanime-studio/design";
import { useRouter } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { searchOf } from "../../lib/workspace/workspaces";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";

/** What the address asks of the list. */
export type ModulesAsked = Partial<typeof modulesSearch.Type>;

interface ModuleFrameProps {
  asked: ModulesAsked;
  /** The module that the page is about, on a page below the list. */
  module?: string;
  children: ReactNode;
}

/** The page around the modules, with the way back to the list. */
export function ModuleFrame({ asked, module, children }: ModuleFrameProps) {
  const t = useWords();
  const router = useRouter();
  const search = searchOf(asked.workspace);
  const list = {
    href: router.buildLocation({ to: "/modules", search: asked }).href,
    label: t("plugins"),
  };
  return (
    <StudioFrame header={<Navbar search={search} />} tabs={<TabBar />}>
      {module !== undefined && <StudioPath current={module} levels={[list]} />}
      <PageShell>{children}</PageShell>
    </StudioFrame>
  );
}
