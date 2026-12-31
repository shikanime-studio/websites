import { ToastViewport } from "@astryxdesign/core/Toast";
import { RegistryProvider } from "@effect/atom-react";
import {
  SessionContext,
  SessionMenu,
} from "@shikanime-studio/foundation/auth/client";
import { session } from "../../lib/session";

/** Who is signed in, or the way to do it, as in the header of every app. */
export function SiteUser() {
  return (
    <RegistryProvider>
      <SessionContext value={session}>
        <ToastViewport>
          <SessionMenu />
        </ToastViewport>
      </SessionContext>
    </RegistryProvider>
  );
}
