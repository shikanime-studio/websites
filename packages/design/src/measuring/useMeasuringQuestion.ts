import { useEffect, useSyncExternalStore } from "react";
import { measureVisits, useMeasuring } from "./current-measuring";

const never = () => () => {};

/** The project in Mixpanel. Without its `token`, nothing is recorded or asked. */
export interface MeasuringProject {
  token: string | undefined;
  host?: string | undefined;
}

/**
 * Records visits after a yes only, and says whether to ask: once, and only in
 * the browser, which alone knows whether they answered before.
 */
export function useMeasuringQuestion({
  token,
  host,
}: MeasuringProject): boolean {
  const answer = useMeasuring();
  const isInBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

  useEffect(
    () => (token ? measureVisits({ token, host }) : undefined),
    [token, host],
  );

  return Boolean(token) && isInBrowser && answer === "unasked";
}
