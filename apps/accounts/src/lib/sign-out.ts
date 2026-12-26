import { authClient } from "./auth-client";
import { forgetDrafts } from "./draft";

export async function signOut(): Promise<void> {
  await authClient.signOut();
  forgetDrafts(window.sessionStorage);
  // Loads the app again on purpose: nothing read for them stays.
  window.location.assign("/");
}
