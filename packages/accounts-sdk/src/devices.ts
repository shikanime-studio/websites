import { languages } from "@shikanime-studio/design/i18n/languages";
import { Schema } from "effect";

/**
 * The push services of the browsers there are. An address comes from a page, so
 * without this list Accounts could be made to call any server.
 */
const services = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
];

/** Whether an address is one of a push service that is known. */
export function isPushAddress(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname, port, username, password } = new URL(address);
  return (
    protocol === "https:" &&
    port === "" &&
    username === "" &&
    password === "" &&
    services.some(
      (service) => hostname === service || hostname.endsWith(`.${service}`),
    )
  );
}

const base64url = (length: number) =>
  Schema.String.check(
    Schema.isPattern(new RegExp(`^[\\w-]{${String(length)}}$`)),
  );

export const PushAddress = Schema.String.check(
  Schema.isMaxLength(1000),
  Schema.makeFilter(isPushAddress),
);

/** A browser that is to show news, as its page describes it. */
export const DeviceSchema = Schema.Struct({
  endpoint: PushAddress,
  /** A point of 65 bytes, and a secret of 16. */
  publicKey: base64url(87),
  auth: base64url(22),
  language: Schema.Literals(languages.map(({ code }) => code)),
});
export type Device = (typeof DeviceSchema)["Type"];

export const DeviceStateSchema = Schema.Struct({
  /** What the page asks its browser with. */
  senderKey: Schema.String,
  state: Schema.Literals(["on", "off"]),
});
export type DeviceState = (typeof DeviceStateSchema)["Type"];
