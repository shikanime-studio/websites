import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { copyInSight } from "../../lib/desks/desk-copies";

const deskIn = (search = ""): string | null =>
  new URLSearchParams(search).get("desk");

/** Keeps how a workspace looks as one goes from it to another, or to a page. */
export function useCopyOnLeaving() {
  const router = useRouter();
  useEffect(
    () =>
      router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation }) => {
        const from = deskIn(fromLocation?.searchStr);
        const to = deskIn(toLocation.searchStr);
        const isLeft =
          fromLocation?.pathname !== toLocation.pathname || from !== to;
        if (from !== null && isLeft) copyInSight();
      }),
    [router],
  );
}
