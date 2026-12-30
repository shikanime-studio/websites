import type { StudioOutbox } from "../../outbox-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useEffectEvent } from "react";
import { useStudioUser } from "../../auth/use-session";
import { useSending, useWaiting } from "../../outbox-atoms";

/**
 * Sends the changes that wait, on every page of an app. One that the server
 * refuses is told in a toast, which stays until someone decides about it.
 */
export function SendChanges<C, R, E>({
  outbox,
  nameOf,
}: {
  outbox: Omit<StudioOutbox<C, R, E>, "performAtom">;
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
