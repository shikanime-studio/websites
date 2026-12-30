import { useState } from "react";
import { momentOf } from "../lib/sortie/moment";

/** Where a sortie is in time, as of when the page was opened. */
export function useMoment(sortie: Parameters<typeof momentOf>[0]) {
  const [now] = useState(() => Date.now());
  return momentOf(sortie, now);
}
