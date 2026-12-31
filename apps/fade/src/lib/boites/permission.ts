import type { Wanted } from "@shikanime-studio/foundation/access/begin";
import { beginAt } from "@shikanime-studio/foundation/access/begin";
import { Effect, Schema } from "effect";
import { fn, keepAlive, make } from "effect/reactivity/Atom";
import { boitesAccess } from "./access";

/**
 * Letting Fade keep files in Boites, in a window of its own, so that the open
 * photos stay where they are. That window signs someone in first, where that is
 * needed.
 */

/** The page of that window. */
export const boitesPage = "/boites";

/** The window tells the others here that it is done. */
const Channel = "fade-boites";

/** They said no, or came back without it. */
export class Refused extends Schema.TaggedError<Refused>()("Refused", {}) {}

/** The browser did not let the window open. */
export class NoWindow extends Schema.TaggedError<NoWindow>()("NoWindow", {}) {}

/** Until the window says so, or someone comes back here without it. */
const comeBack = Effect.callback<void>((resume) => {
  const channel = new BroadcastChannel(Channel);
  const done = () => resume(Effect.void);
  channel.addEventListener("message", done);
  window.addEventListener("focus", done);
  return Effect.sync(() => {
    channel.close();
    window.removeEventListener("focus", done);
  });
});

/** Run it in a click. Whether they allowed it is for `boitesAccess` to say. */
export const openBoites: Effect.Effect<void, NoWindow> = Effect.gen(
  function* () {
    const opened = yield* Effect.sync(() =>
      window.open(boitesPage, "_blank", "popup,width=520,height=720"),
    );
    if (!opened) return yield* new NoWindow();
    yield* comeBack;
  },
);

/** The same, for a button. */
export const allowFilesAtom = fn(() => openBoites);

/** What the window asks for, in the order that Fade's server needs it. */
const wantedFor = {
  NotSignedIn: "account",
  NotAllowed: "files",
} as const satisfies Record<string, Wanted>;

/** Leads to where Accounts asks for it, unless it was just asked. */
const askFor = (missing: keyof typeof wantedFor, asked: string | null) =>
  Effect.gen(function* () {
    // It would go round for ever, as in a browser that keeps no cookies.
    if (asked === missing) return yield* new Refused();
    const back = `${boitesPage}?asked=${missing}`;
    const url = yield* beginAt(wantedFor[missing], back);
    window.location.replace(url);
    return yield* Effect.never;
  });

/** What that window does, once for each time that its page is loaded. */
export const allowedAtom = keepAlive(
  make(
    Effect.gen(function* () {
      const search = new URLSearchParams(window.location.search);
      if (search.has("error")) return yield* new Refused();
      const asked = search.get("asked");
      yield* boitesAccess.pipe(
        Effect.catchTags({
          NotSignedIn: () => askFor("NotSignedIn", asked),
          NotAllowed: () => askFor("NotAllowed", asked),
        }),
      );
      yield* Effect.sync(() => {
        const channel = new BroadcastChannel(Channel);
        channel.postMessage("done");
        channel.close();
        window.close();
      });
    }),
  ),
);
