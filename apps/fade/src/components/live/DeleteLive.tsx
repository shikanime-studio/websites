import type { LiveModule } from "../../lib/live/live-modules";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useDeleteWhy } from "../../hooks/plugins/useDeleteWhy";
import { useWords } from "../../i18n/messages";
import { forgetLiveAtom, liveSwitch } from "../../lib/live/live-modules";

/** Deletes a module with what it keeps and may do, once that is sure. */
export function DeleteLive({ live }: { live: LiveModule }) {
  const t = useWords();
  const { id, label: name } = live.declaration;
  const forget = useAtomSet(forgetLiveAtom);
  const why = useDeleteWhy(liveSwitch(id));
  const [isAsking, setIsAsking] = useState(false);
  return (
    <div>
      <Button
        label={t("live.delete", { name })}
        onClick={() => setIsAsking(true)}
        size="sm"
        variant="ghost"
      />
      <AlertDialog
        actionLabel={t("live.delete", { name })}
        description={why(t("live.deleteWhy"))}
        isOpen={isAsking}
        onAction={() => forget(id)}
        onOpenChange={setIsAsking}
        title={t("live.deleteTitle", { name })}
      />
    </div>
  );
}
