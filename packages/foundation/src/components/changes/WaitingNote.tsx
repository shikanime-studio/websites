import type { StudioOutbox } from "../../outbox-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWaiting } from "../../outbox-atoms";

/** Says of something on the page that it is not sent yet, and takes it back. */
export function WaitingNote<C, R, E>({
  outbox,
  isAbout,
}: {
  outbox: Pick<StudioOutbox<C, R, E>, "dropAtom" | "waitingAtom">;
  /** Which changes belong to what it stands next to. */
  isAbout: (change: C) => boolean;
}) {
  const words = useStudioWords();
  const drop = useAtomSet(outbox.dropAtom);
  const waiting = useWaiting(outbox).filter(
    ({ change, refusal }) => refusal === null && isAbout(change),
  );
  if (waiting.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <span className="studio-label inline-flex items-center gap-2">
        <span aria-hidden className="studio-led studio-led--off" />
        {words.changesWaiting}
      </span>
      <Button
        label={words.discard}
        onClick={() => {
          for (const { id } of waiting) drop(id);
        }}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
