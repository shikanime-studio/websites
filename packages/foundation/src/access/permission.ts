import type { Access } from "@shikanime-studio/sdk/scopes";
import type { Wanted } from "./begin";
import { Effect, Schedule, Schema } from "effect";
import {
  fn,
  keepAlive,
  make,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { usualLooks } from "../usual";
import { beginAt } from "./begin";

/**
 * Letting this app do something in another one, in a window of its own, so that
 * what is open stays where it is. That window signs someone in first, where that
 * is needed.
 */

/** They said no, or came back without it. */
export class Refused extends Schema.TaggedError<Refused>()("Refused", {}) {}

/** The browser did not let the window open. */
export class NoWindow extends Schema.TaggedError<NoWindow>()("NoWindow", {}) {}

/** What still has to be asked for, as the app's own server says it. */
const Missing = Schema.Struct({
  _tag: Schema.Literals(["NotSignedIn", "NotAllowed"]),
});
// eslint-disable-next-line ts/no-redeclare
type Missing = typeof Missing.Type;

interface Asked {
  /** The page of that window. */
  readonly page: string;
  /** The name of the other app. */
  readonly other: string;
  readonly access: Access;
  /** Fails with what is missing, and passes once they allowed it. */
  readonly check: Effect.Effect<unknown, unknown>;
}

/** Until the window says that it is done, or someone comes back without it. */
const comeBack = (page: string) =>
  Effect.callback<void>((resume) => {
    const channel = new BroadcastChannel(page);
    const done = () => resume(Effect.void);
    channel.addEventListener("message", done);
    window.addEventListener("focus", done);
    return Effect.sync(() => {
      channel.close();
      window.removeEventListener("focus", done);
    });
  });

const opening = (page: string): Effect.Effect<Window, NoWindow> =>
  Effect.suspend(() => {
    const opened = window.open(page, "_blank", "popup,width=520,height=720");
    return opened ? Effect.succeed(opened) : Effect.fail(new NoWindow());
  });

const openWindow = (page: string): Effect.Effect<void, NoWindow> =>
  Effect.andThen(opening(page), comeBack(page));

const closed = (opened: Window) =>
  Effect.sync(() => opened.closed).pipe(
    Effect.repeat({
      until: (isClosed) => isClosed,
      schedule: Schedule.spaced(usualLooks),
    }),
    Effect.asVoid,
  );

/**
 * For another app to get its own permission: `url` is the page of its window
 * there. It can't tell this page that it is done, which looks whether it closed.
 */
export const windowOf = (url: string) => {
  const open = Effect.flatMap(opening(url), (opened) =>
    Effect.raceFirst(comeBack(url), closed(opened)),
  );
  return { open, openAtom: fn(() => open) };
};

const tellAndClose = (page: string) =>
  Effect.sync(() => {
    const channel = new BroadcastChannel(page);
    channel.postMessage("done");
    channel.close();
    window.close();
  });

const isMissing = Schema.is(Missing);

/** Leads to where Accounts asks for it, unless it was just asked. */
const askFor = (page: string, access: Access, { _tag }: Missing) =>
  Effect.gen(function* () {
    const asked = new URLSearchParams(window.location.search).get("asked");
    // It would go round for ever, as in a browser that keeps no cookies.
    if (asked === _tag) return yield* new Refused();
    const wanted: Wanted = _tag === "NotSignedIn" ? "account" : access;
    const url = yield* beginAt(wanted, `${page}?asked=${_tag}`);
    window.location.replace(url);
    return yield* Effect.never;
  });

/** What the window does, once for each time that its page is loaded. */
const runWindow = ({ page, access, check }: Asked) =>
  Effect.gen(function* () {
    if (new URLSearchParams(window.location.search).has("error"))
      return yield* new Refused();
    yield* check.pipe(
      Effect.catchIf(isMissing, (missing) => askFor(page, access, missing)),
    );
    yield* tellAndClose(page);
  });

/** One thing that this app asks for in another one, and the window for it. */
export const permissionFor = (asked: Asked) => {
  /** Run it in a click. Whether they allowed it is for `check` to say. */
  const open = openWindow(asked.page);
  return {
    page: asked.page,
    other: asked.other,
    open,
    /** The same, for a button. */
    openAtom: fn(() => open),
    /**
     * For the page of the window. The server has no window, so what it draws
     * waits as that does at first.
     */
    allowedAtom: make(runWindow(asked)).pipe(keepAlive, withServerValueInitial),
  };
};
export type Permission = ReturnType<typeof permissionFor>;
