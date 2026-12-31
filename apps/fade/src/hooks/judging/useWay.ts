import type { Way } from "../../lib/judging/ways";
import { useAtomSet } from "@effect/atom-react";
import { useViewInAddress } from "@shikanime-studio/design/router";
import { roundAtom } from "../../lib/judging/round-atoms";
import { Ways } from "../../lib/judging/ways";

/** How the photos of the Library are looked at. The grid is the usual way. */
export function useWay(): readonly [Way, (way: Way) => void] {
  const [asked, show] = useViewInAddress("way");
  const leaveDuel = useAtomSet(roundAtom("duel"));
  const way = Ways.find((one) => one === asked) ?? "grid";
  return [
    way,
    (next) => {
      // Who comes back begins with what has no mark by then.
      leaveDuel({ _tag: "leave" });
      show(next === "grid" ? null : next);
    },
  ];
}
