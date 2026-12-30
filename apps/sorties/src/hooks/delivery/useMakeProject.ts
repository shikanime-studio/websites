import type { Delivery } from "../../lib/types";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { takeLinkUrl } from "@shikanime-studio/fade-sdk/take-link";
import { Exit } from "effect";
import { useState } from "react";
import { FADE_SITE } from "../../lib/config";
import { isRefused } from "../../lib/failures";
import { Client } from "../../rpc/client";
import { useWhy } from "../useWhy";

/** Makes the project of a sortie in Fade, and goes there with the photos. */
export function useMakeProject({
  delivery: { id, transfer },
  onRefused,
  token,
}: {
  delivery: Delivery;
  /** They took back in Accounts that Sorties may do it. */
  onRefused: () => Promise<void>;
  token: string;
}) {
  const why = useWhy();
  const toast = useToast();
  const [isMaking, setIsMaking] = useState(false);
  const makeProject = useAtomSet(Client.mutation("makeProject"), {
    mode: "promiseExit",
  });

  async function make() {
    setIsMaking(true);
    const exit = await makeProject({
      payload: { delivery: id },
      reactivityKeys: [{ deliveries: [token] }],
    });
    if (Exit.isSuccess(exit)) {
      window.location.assign(
        takeLinkUrl(FADE_SITE, transfer, exit.value.project),
      );
      return;
    }
    setIsMaking(false);
    if (isRefused(exit.cause)) await onRefused();
    else toast({ body: why(exit.cause), type: "error" });
  }

  return { isMaking, make };
}
