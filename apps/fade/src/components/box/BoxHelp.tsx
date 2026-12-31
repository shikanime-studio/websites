import type { BoxState } from "../../lib/box/box-atoms";
import { useAtomValue } from "@effect/atom-react";
import { SignInButton } from "@shikanime-studio/foundation/auth/client";
import { boitesAtom } from "../../lib/drive/drive-atoms";
import { ConnectAgain } from "../drive/ConnectAgain";

/** The button that helps with what stopped the sync, where there is one. */
export function BoxHelp({ state }: { state: Pick<BoxState, "stopped"> }) {
  const boites = useAtomValue(boitesAtom);
  switch (state.stopped?._tag) {
    case "NotSignedIn":
      return <SignInButton />;
    case "FilesNotAllowed":
      return boites && <ConnectAgain drive={boites} />;
    default:
      return null;
  }
}
