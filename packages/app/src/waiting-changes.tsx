import type { StudioOutbox } from "./outbox-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useEffectEvent } from "react";
import { useStudioUser } from "./auth/use-session";
import { useSending, useWaiting } from "./outbox-atoms";

/**
 * Sends the changes that wait, on every page of an app. One that the server
 * refuses is told in a toast, which stays until someone decides about it.
 */
export function SendChanges<C, E>({
  outbox,
  nameOf,
}: {
  outbox: StudioOutbox<C, E>;
  /** What a change is, in the words of the app. */
  nameOf: (change: C) => string;
}) {
  useSending(outbox);
  return useWaiting(outbox).map(({ id, change, refusal }) =>
    refusal === null ? null : (
      <RefusedChange id={id} key={id} name={nameOf(change)} outbox={outbox} />
    ),
  );
}

function RefusedChange<C, E>({
  id,
  name,
  outbox,
}: {
  id: string;
  name: string;
  outbox: StudioOutbox<C, E>;
}) {
  const words = useStudioWords();
  const toast = useToast();
  const user = useStudioUser();
  const drop = useAtomSet(outbox.dropAtom);
  const again = useAtomSet(outbox.againAtom);
  const say = useEffectEvent(() =>
    toast({
      body: (
        <span className="flex flex-col items-start gap-3">
          <span className="flex flex-col">
            <span>{name}</span>
            <span>{words.changeRefused}</span>
          </span>
          <span className="flex flex-wrap gap-2">
            <Button
              className="border border-current"
              label={words.tryAgain}
              onClick={() => {
                if (user) again({ owner: user.id, id });
              }}
              size="sm"
              variant="ghost"
            />
            <Button
              className="border border-current"
              label={words.discard}
              onClick={() => {
                drop(id);
              }}
              size="sm"
              variant="ghost"
            />
          </span>
        </span>
      ),
      type: "error",
      uniqueID: id,
    }),
  );
  // It goes with the refusal.
  useEffect(() => say(), [id]);
  return null;
}

/** Says of something on the page that it is not sent yet, and takes it back. */
export function WaitingNote<C, E>({
  outbox,
  isAbout,
}: {
  outbox: StudioOutbox<C, E>;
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
