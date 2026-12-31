import type { StudioOutbox } from "../../outbox-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useAttention } from "../../attention/use-attention";
import { useStudioUser } from "../../auth/use-session";
import { useSending, useWaiting } from "../../outbox-atoms";

/**
 * Sends the changes that wait, on every page of an app. One that the server
 * refuses is behind the warning sign until someone decides about it.
 */
export function SendChanges<C, R, E>({
  outbox,
  nameOf,
}: {
  outbox: Omit<StudioOutbox<C, R, E>, "performAtom" | "saturation">;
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

function RefusedChange<C, R, E>({
  id,
  name,
  outbox,
}: {
  id: string;
  name: string;
  outbox: Pick<StudioOutbox<C, R, E>, "againAtom" | "dropAtom">;
}) {
  const words = useStudioWords();
  const user = useStudioUser();
  const drop = useAtomSet(outbox.dropAtom);
  const again = useAtomSet(outbox.againAtom);
  // It goes with the refusal.
  useAttention({
    id,
    what: name,
    help: words.changeRefused,
    actions: (
      <>
        <Button
          label={words.tryAgain}
          onClick={() => {
            if (user) again({ owner: user.id, id });
          }}
          size="sm"
          variant="secondary"
        />
        <Button
          label={words.discard}
          onClick={() => {
            drop(id);
          }}
          size="sm"
          variant="ghost"
        />
      </>
    ),
  });
  return null;
}
