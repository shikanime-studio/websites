import { Dialog } from "@astryxdesign/core/Dialog";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { askedGroupAtom } from "../../lib/workspace/group-atoms";
import { GroupForm } from "./GroupForm";

/** Asks what a group is called and which tools are in it. */
export function GroupDialog() {
  const t = useWords();
  const [asked, ask] = useAtom(askedGroupAtom);
  const isNew = asked !== null && "isNew" in asked;
  const title = t(isNew ? "groups.new" : "groups.change");
  return (
    <Dialog
      aria-label={title}
      isOpen={asked !== null}
      maxHeight="90dvh"
      onOpenChange={(open) => (open ? null : ask(null))}
      purpose="form"
    >
      {asked !== null && (
        <GroupForm
          group={isNew ? { ...asked, id: crypto.randomUUID() } : asked}
          isNew={isNew}
          title={title}
          onClose={() => ask(null)}
        />
      )}
    </Dialog>
  );
}
