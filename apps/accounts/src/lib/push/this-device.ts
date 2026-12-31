import type { Language } from "@shikanime-studio/design/i18n/languages";
import { DeviceSchema } from "@shikanime-studio/accounts-sdk/devices";
import { Effect, Schema } from "effect";
import { call } from "../../rpc/client";
import { PAGE_POLICY } from "../config";

export type ThisDevice = "blocked" | "missing" | "off" | "on";

/** The browser would not sign up with the service that brings it the news. */
export class PushFailed extends Schema.TaggedError<PushFailed>()("PushFailed", {
  cause: Schema.Defect(),
}) {}

/** One thing asked of the browser, which can refuse any of them. */
const browser = <A>(ask: () => Promise<A>) =>
  Effect.tryPromise({ try: ask, catch: (cause) => new PushFailed({ cause }) });

/**
 * The worker that shows them. There is none in development. A browser that
 * refuses workers never says so, so a first visit is given some time.
 */
const worker = Effect.gen(function* () {
  if (
    !import.meta.env.PROD ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  )
    return undefined;
  return yield* browser(() => navigator.serviceWorker.ready).pipe(
    Effect.timeoutOrElse({
      duration: PAGE_POLICY.workerPatience,
      orElse: () => Effect.succeed(undefined),
    }),
  );
});

const base64url = (buffer: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer ?? new ArrayBuffer())))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** What the browser gave, or a failure when it is not what Accounts takes. */
const deviceOf = (subscription: PushSubscription, language: Language) =>
  Schema.decodeUnknownEffect(DeviceSchema)({
    endpoint: subscription.endpoint,
    publicKey: base64url(subscription.getKey("p256dh")),
    auth: base64url(subscription.getKey("auth")),
    language,
  }).pipe(Effect.mapError((cause) => new PushFailed({ cause })));

const keep = (subscription: PushSubscription, language: Language) =>
  Effect.flatMap(deviceOf(subscription, language), (device) =>
    call((client) => client("keepDevice", device)),
  );

/** No one's either, once nobody is signed in. A server that is away fails. */
const isKeptHere = (endpoint: string) =>
  call((client) => client("getDevice", { endpoint })).pipe(
    Effect.map(({ state }) => state === "on"),
    Effect.catchTag("NotSignedIn", () => Effect.succeed(false)),
  );

/**
 * Whether this browser shows news for who is signed in. If it still did so for
 * someone who was here before and never signed out, it stops. The words are sent
 * in one language, so the one of this page is told again each time.
 */
export const readThisDevice = Effect.fn("readThisDevice")(function* (
  language: Language,
) {
  const registration = yield* worker;
  if (!registration) return "missing" as const;
  if (Notification.permission === "denied") return "blocked" as const;
  const read = browser(() => registration.pushManager.getSubscription());
  const subscription = yield* read;
  if (!subscription || Notification.permission !== "granted")
    return "off" as const;
  const { endpoint } = subscription;
  if (!(yield* isKeptHere(endpoint))) {
    // Unless someone turned it on in the meantime, which made a new one.
    const latest = yield* read;
    if (latest?.endpoint === endpoint)
      yield* browser(() => latest.unsubscribe());
    return "off" as const;
  }
  yield* keep(subscription, language);
  return "on" as const;
});

/** Asks for the permission, on a press, and starts showing them. */
export const turnOn = Effect.fn("turnOn")(function* (language: Language) {
  const registration = yield* worker;
  if (!registration) return "missing" as const;
  // First, as a browser only asks right after a press.
  const permission = yield* browser(() => Notification.requestPermission());
  if (permission === "denied") return "blocked" as const;
  if (permission !== "granted") return "off" as const;
  // One of an earlier key, or of who was signed in before, is not used again.
  const { pushManager } = registration;
  const earlier = yield* browser(() => pushManager.getSubscription());
  if (earlier) yield* browser(() => earlier.unsubscribe());
  const { senderKey } = yield* call((client) =>
    client("getDevice", { endpoint: null }),
  );
  const subscription = yield* browser(() =>
    pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: senderKey,
    }),
  );
  yield* keep(subscription, language);
  return "on" as const;
});

export const turnOff = Effect.fn("turnOff")(function* () {
  const registration = yield* worker;
  const subscription = registration
    ? yield* browser(() => registration.pushManager.getSubscription())
    : null;
  if (!subscription) return "off" as const;
  const { endpoint } = subscription;
  yield* call((client) => client("forgetDevice", { endpoint }));
  yield* browser(() => subscription.unsubscribe());
  return "off" as const;
});
