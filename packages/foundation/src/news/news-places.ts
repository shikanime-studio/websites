import { DeviceStateSchema } from "@shikanime-studio/accounts-sdk/devices";
import { EmailNewsSchema } from "@shikanime-studio/accounts-sdk/email-news";
import {
  newsPlacesPath,
  NewsPlacesRpcs,
} from "@shikanime-studio/accounts-sdk/news-places";
import * as Copies from "@shikanime-studio/sdk/copies";
import { onePerSite, studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { Layer } from "effect";
import { refreshOnWindowFocus, withReactivity } from "effect/reactivity/Atom";
import { windowOf } from "../access/permission";
import { sendToAccounts } from "./send";

/** What to read again once one of them is changed. */
export const EmailNewsKeys = ["emailNews"];
export const DeviceNewsKeys = ["deviceNews"];

/** Where else the news comes, by where Accounts is. */
export const newsPlacesAt = onePerSite((accountsSite: string) => {
  const { Client, kept } = studioRpc(
    "studio/NewsPlaces",
    NewsPlacesRpcs,
    () => sendToAccounts,
    Layer.empty,
    `${accountsSite}${newsPlacesPath}`,
  );
  return {
    emailAtom: kept(
      Copies.device.of(["getEmailNews"], EmailNewsSchema),
      (client) => client("getEmailNews", undefined),
    ).pipe(withReactivity(EmailNewsKeys), refreshOnWindowFocus),
    setEmailAtom: Client.mutation("setEmailNews"),
    deviceAtom: kept(
      Copies.device.of(["getDeviceNews"], DeviceStateSchema.fields.state),
      (client) => client("getDeviceNews", undefined),
    ).pipe(withReactivity(DeviceNewsKeys), refreshOnWindowFocus),
    endDeviceAtom: Client.mutation("endDeviceNews"),
    /**
     * A browser shows news of one site for each that it asked about. Accounts
     * is that one for every app, or each would show the same.
     */
    beginDevice: windowOf(`${accountsSite}/device-news`).open,
  };
});
