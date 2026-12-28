import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Device } from "./device-schema";
import { Effect, Schema } from "effect";
import { run } from "../../rpc/client";
import { DeviceSchema } from "./device-schema";

export type ThisDevice = "blocked" | "missing" | "off" | "on";

const readDevice = Schema.decodeUnknownPromise(DeviceSchema);

/** How long a first visit may take to set the worker up. */
const patience = 10_000;

/** The worker that shows them. There is none in development. */
async function worker(): Promise<ServiceWorkerRegistration | undefined> {
  if (
    !import.meta.env.PROD ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  )
    return undefined;
  return Promise.race([
    navigator.serviceWorker.ready,
    // A browser that refuses workers never says so.
    new Promise<undefined>((resolve) => {
      setTimeout(resolve, patience, undefined);
    }),
  ]);
}

const base64url = (buffer: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer ?? new ArrayBuffer())))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** What the browser gave, or a failure when it is not what Accounts takes. */
const deviceOf = (
  subscription: PushSubscription,
  language: Language,
): Promise<Device> =>
  readDevice({
    endpoint: subscription.endpoint,
    publicKey: base64url(subscription.getKey("p256dh")),
    auth: base64url(subscription.getKey("auth")),
    language,
  });

const ask = (endpoint: string | null) =>
  run((client) => client("getDevice", { endpoint }));

/** No one's either, once nobody is signed in. A server that is away fails. */
const isKeptHere = async (endpoint: string) => {
  const { state } = await run((client) =>
    client("getDevice", { endpoint }).pipe(
      Effect.catchTag("NotSignedIn", () =>
        Effect.succeed({ state: "off" as const }),
      ),
    ),
  );
  return state === "on";
};

/**
 * Whether this browser shows news for who is signed in. If it still did so for
 * someone who was here before and never signed out, it stops. The words are sent
 * in one language, so the one of this page is told again each time.
 */
export async function readThisDevice(language: Language): Promise<ThisDevice> {
  const registration = await worker();
  if (!registration) return "missing";
  if (Notification.permission === "denied") return "blocked";
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription || Notification.permission !== "granted") return "off";
  const { endpoint } = subscription;
  if (!(await isKeptHere(endpoint))) {
    // Unless someone turned it on in the meantime, which made a new one.
    const latest = await registration.pushManager.getSubscription();
    if (latest?.endpoint === endpoint) await latest.unsubscribe();
    return "off";
  }
  const device = await deviceOf(subscription, language);
  await run((client) => client("keepDevice", device));
  return "on";
}

/** Asks for the permission, on a press, and starts showing them. */
export async function turnOn(language: Language): Promise<ThisDevice> {
  const registration = await worker();
  if (!registration) return "missing";
  // First, as a browser only asks right after a press.
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  // One of an earlier key, or of who was signed in before, is not used again.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const { senderKey } = await ask(null);
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: senderKey,
  });
  const device = await deviceOf(subscription, language);
  await run((client) => client("keepDevice", device));
  return "on";
}

export async function turnOff(): Promise<ThisDevice> {
  const registration = await worker();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return "off";
  const { endpoint } = subscription;
  await run((client) => client("forgetDevice", { endpoint }));
  await subscription.unsubscribe();
  return "off";
}
