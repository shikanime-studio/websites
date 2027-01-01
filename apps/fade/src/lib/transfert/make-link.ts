import type { Language } from "@shikanime-studio/design/i18n";
import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type {
  FileToSend,
  ReadFiles,
  SendStep,
} from "@shikanime-studio/foundation/sending/files";
import type { Details } from "@shikanime-studio/transfert-sdk/details";
import type { EmailLink } from "@shikanime-studio/transfert-sdk/recipients";
import type { FnContext } from "effect/reactivity/Atom";
import type { ReadyLink } from "./making";
import { detailsOf } from "@shikanime-studio/foundation/sending/draft";
import { putFiles } from "@shikanime-studio/foundation/sending/files";
import { everyoneIn } from "@shikanime-studio/foundation/sending/recipients";
import { storeFile } from "@shikanime-studio/foundation/sending/store-file";
import {
  randomTransferId,
  transferUrl,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Equal, Ref } from "effect";
import { TRANSFERT_SITE } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { filesToSend } from "../export/files-to-send";
import { emailLink, openLink, revokeLink } from "./transfert";

/** A link that was begun, and what was said of it. */
interface Begun {
  readonly id: string;
  readonly details: Details;
}

/** What is kept while the window is open, so that trying again goes on. */
interface Kept {
  readonly files: readonly FileToSend[];
  readonly read: ReadFiles;
  /** Null before the first try, and once all photos are behind it. */
  readonly begun: Ref.Ref<Begun | null>;
}

/** It ends by itself when nobody hears this. */
const takeBack = ({ begun }: Kept) =>
  Effect.gen(function* () {
    const left = yield* Ref.getAndSet(begun, null);
    if (left !== null) yield* Effect.ignore(revokeLink(left.id), { log: true });
  });

/** Closing the window before the end leaves no half link behind. */
export const keptAtom = editsRuntime.atom(({ registry }) =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const files = yield* filesToSend(registry);
      const begun = yield* Ref.make<Begun | null>(null);
      return { files, read: new Map(), begun } satisfies Kept;
    }),
    takeBack,
  ),
);

/**
 * The same link as the last time, unless something else is said of it now: what
 * a link says is set when it is made.
 */
const linkFor = (kept: Kept, details: Details) =>
  Effect.gen(function* () {
    const last = yield* Ref.get(kept.begun);
    if (last !== null && Equal.equals(last.details, details)) return last.id;
    yield* takeBack(kept);
    const id = randomTransferId();
    yield* Ref.set(kept.begun, { id, details });
    return id;
  });

type Addresses = (typeof EmailLink.Type)["addresses"];

interface ToEmail {
  readonly id: string;
  readonly addresses: Addresses;
  readonly language: Language;
}

/** A link works without its emails, so that they fail is only told. */
const tryEmails = (link: ToEmail) =>
  link.addresses.length === 0
    ? Effect.succeed([])
    : Effect.catch(emailLink(link), (cause) =>
        Effect.as(
          Effect.logWarning("The emails of a link did not go out", cause),
          link.addresses.map((address) => ({
            address,
            outcome: "unavailable" as const,
          })),
        ),
      );

interface ToMake {
  readonly draft: Draft;
  readonly language: Language;
  readonly report: (step: SendStep) => void;
}

/** Draws the chosen photos, puts them behind a link, and emails that one. */
export const makeLinkAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (
    { draft, language, report }: ToMake,
    get: FnContext,
  ) {
    const kept = yield* get.result(keptAtom);
    const { title, ...details } = detailsOf(draft);
    const id = yield* linkFor(kept, { title, ...details });
    yield* putFiles(
      { store: storeFile },
      (files) =>
        Effect.map(openLink({ id, title, files, details }), (opened) => ({
          ...opened,
          site: TRANSFERT_SITE,
        })),
      kept.files,
      kept.read,
      report,
    );
    yield* Ref.set(kept.begun, null);
    const addresses = everyoneIn(draft.recipients);
    return {
      id,
      url: transferUrl(TRANSFERT_SITE, id),
      hasPassword: details.password !== null,
      recipients: yield* tryEmails({ id, addresses, language }),
    } satisfies ReadyLink;
  }),
);

/** Tries the emails again that did not go out. */
export const emailAgainAtom = editsRuntime.fn((link: ToEmail) =>
  tryEmails(link),
);
