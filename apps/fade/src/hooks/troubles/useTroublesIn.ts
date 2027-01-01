import type { Trouble } from "../../lib/troubles/troubles";
import { useAtomValue } from "@effect/atom-react";
import { troublesAtom } from "../../lib/troubles/trouble-atoms";
import { troublesIn } from "../../lib/troubles/troubles";

/** What is wrong in any tile now, or in any tab of a phone, by its id. */
export function useTroublesIn(): (tile: string) => readonly Trouble[] {
  const all = useAtomValue(troublesAtom);
  return (tile) => troublesIn(all, tile);
}
