import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type { ModulePlace } from "../../lib/kept/kept-atoms";
import { useAtomValue } from "@effect/atom-react";
import { Cloud, HardDrive } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { placeOfModuleAtom } from "../../lib/kept/kept-atoms";

const places: Record<
  ModulePlace,
  { readonly Icon: LucideIcon; readonly label: MessageKey }
> = {
  here: { Icon: HardDrive, label: "project.here" },
  syncing: { Icon: Cloud, label: "sync.busy" },
  synced: { Icon: Cloud, label: "project.synced" },
};

/** Where a module that someone added is, as a project says it. */
export function ModuleWhere({ of }: { of: string }) {
  const t = useWords();
  const { Icon, label } = places[useAtomValue(placeOfModuleAtom(of))];
  return (
    <p
      className="text-secondary m-0 flex h-6 items-center gap-2 text-sm"
      role="status"
    >
      <Icon aria-hidden className="h-4 w-4 shrink-0" />
      <span className="min-w-0 truncate">{t(label)}</span>
    </p>
  );
}
