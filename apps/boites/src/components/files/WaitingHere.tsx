import { useIsOnline } from "@shikanime-studio/design";
import { useWaiting } from "@shikanime-studio/foundation/outbox-atoms";
import { WaitingNote } from "@shikanime-studio/foundation/waiting-note";
import { useWords } from "../../i18n/messages";
import { filesOutbox } from "../../lib/files/files-outbox";

/**
 * What is only on this device, in any folder. Not while it is on its way, which
 * each file says of itself.
 */
export function WaitingHere() {
  const t = useWords();
  const isOnline = useIsOnline();
  const [here] = useWaiting(filesOutbox);
  if (!here || (isOnline && here.change.problem === null)) return null;
  const { name, count } = here.change;
  return (
    <section
      aria-label={t("files.waiting")}
      className="border-border flex flex-col gap-2 border p-3"
    >
      <span className="truncate text-sm">
        {t("files.waitingItems", { name, count })}
      </span>
      <WaitingNote isAbout={() => true} outbox={filesOutbox} />
    </section>
  );
}
