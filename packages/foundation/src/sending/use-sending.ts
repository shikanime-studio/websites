import type { Draft } from "./draft";
import type { SendFailure } from "./failures";
import type { FileToSend, ReadFiles, SentLink } from "./files";
import type { Door } from "./permission";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { addressesIn } from "@shikanime-studio/sdk/recipients";
import { Data, Effect, Fiber } from "effect";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { detailsOf } from "./draft";
import { sendFiles, SendStep } from "./files";
import { openDoor } from "./permission";
import { sendServer } from "./send-server";

/** Where someone is on the way from files of an app to a link. */
export type Stage = Data.TaggedEnum<{
  /** It is not known yet whether Transfert may be used for them. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Checking: {};
  /** They have to sign in or to allow it first, or nothing answered. */
  Outside: { readonly failure: SendFailure; readonly door: Door | null };
  /** They say what the link is. */
  Writing: { readonly failure: SendFailure | null };
  Working: { readonly step: SendStep };
  Sent: { readonly link: SentLink };
}>;
// eslint-disable-next-line ts/no-redeclare
export const Stage = Data.taggedEnum<Stage>();

const letters = "0123456789abcdefghijklmnopqrstuvwxyz";
const newId = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(20)),
    (byte) => letters[byte % letters.length],
  ).join("");

const outsideOf = (failure: SendFailure) =>
  Stage.Outside({
    failure,
    door:
      failure._tag === "NotSignedIn" || failure._tag === "NotConnected"
        ? failure._tag
        : null,
  });

/** Goes with the window: what is not finished when it closes is taken back. */
export function useSending(
  files: readonly FileToSend[],
  onSent: (link: SentLink) => void,
) {
  const language = useLanguage();
  const [stage, setStage] = useState<Stage>(Stage.Checking());
  const [id, setId] = useState(newId);
  const readRef = useRef<ReadFiles>(new Map());
  const workRef = useRef<Fiber.Fiber<void> | null>(null);
  const isBegunRef = useRef(false);

  // What shows stays until there is an answer.
  const check = Effect.match(sendServer.check, {
    onFailure: (failure) => setStage(outsideOf(failure)),
    onSuccess: () => setStage(Stage.Writing({ failure: null })),
  });

  /** Ends what is under way, and the link that it was for. */
  const drop = () => {
    const work = workRef.current;
    workRef.current = null;
    if (work) Effect.runFork(Fiber.interrupt(work));
    if (!isBegunRef.current) return;
    isBegunRef.current = false;
    // It ends by itself when nobody hears this.
    Effect.runFork(Effect.ignore(sendServer.revoke(id)));
  };
  const leave = useEffectEvent(drop);
  const begin = useEffectEvent(() => Effect.runFork(check));
  useEffect(() => {
    const asking = begin();
    return () => {
      Effect.runFork(Fiber.interrupt(asking));
      leave();
    };
  }, []);

  // Someone who comes back from the other tab has probably allowed it there.
  const isOutside = stage._tag === "Outside" && stage.door !== null;
  useEffect(() => {
    if (!isOutside) return;
    const look = () => {
      begin();
    };
    window.addEventListener("focus", look);
    return () => window.removeEventListener("focus", look);
  }, [isOutside]);

  return {
    stage,
    check: () => Effect.runPromise(check),
    knock: (door: Door) =>
      Effect.runPromise(
        Effect.match(openDoor(door), {
          onFailure: (failure) => setStage(Stage.Outside({ failure, door })),
          onSuccess: () => {},
        }),
      ),
    send: (draft: Draft) => {
      isBegunRef.current = true;
      setStage(
        Stage.Working({
          step: SendStep.Preparing({ done: 0, total: files.length }),
        }),
      );
      const details = detailsOf(draft);
      const { addresses } = addressesIn(draft.recipients);
      workRef.current = Effect.runFork(
        sendFiles(
          sendServer,
          { id, files, details, addresses, language },
          readRef.current,
          (step) => setStage(Stage.Working({ step })),
        ).pipe(
          Effect.match({
            onFailure: (failure) => setStage(Stage.Writing({ failure })),
            onSuccess: (link) => {
              isBegunRef.current = false;
              setStage(Stage.Sent({ link }));
              onSent(link);
            },
          }),
        ),
      );
    },
    stop: () => {
      drop();
      setId(newId());
      setStage(Stage.Writing({ failure: null }));
    },
    /** Tries the emails again that did not go out. */
    emailAgain: (link: SentLink, to: readonly string[]) =>
      Effect.runPromise(
        Effect.match(
          sendServer.email({
            id: link.id,
            addresses: addressesIn(to.join(" ")).addresses,
            language,
          }),
          {
            onFailure: (failure): SendFailure | null => failure,
            onSuccess: (told) => {
              const recipients = link.recipients.map(
                (before) =>
                  told.find(({ email }) => email === before.email) ?? before,
              );
              setStage(Stage.Sent({ link: { ...link, recipients } }));
              return null;
            },
          },
        ),
      ),
  };
}
