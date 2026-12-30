import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef } from "react";
import { follow, notFollowing } from "../lib/following";

/**
 * In milliseconds, between two changes of the address. Browsers refuse them
 * when there are too many, as while an arrow key is held.
 */
const Rest = 250;

interface Followed {
  /** Where it is in the address of the editor. */
  readonly part: "photo" | "only";
  /** What is on screen. Nothing at all is an empty text, left out there. */
  readonly shown: string | undefined;
  /** Whether what an address says can be shown. */
  readonly isKnown: (asked: string) => boolean;
  readonly show: (asked: string) => void;
}

/**
 * What is on screen in the address, so that a refresh, the back button and
 * another tab each keep to their own. It is not a step of its own to go back.
 */
export function useFollowed({ part, shown, isKnown, show }: Followed) {
  const asked = useSearch({ from: "/project/{-$project}" })[part];
  const navigate = useNavigate();
  const router = useRouter();
  const followingRef = useRef(notFollowing);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wroteAtRef = useRef(-Infinity);

  const write = (writing: string) => {
    const { pathname } = router.latestLocation;
    timerRef.current = setTimeout(
      () => {
        if (router.latestLocation.pathname !== pathname) return;
        wroteAtRef.current = performance.now();
        void navigate({
          to: ".",
          search: (prev: Record<string, unknown>) => ({
            ...prev,
            [part]: writing || undefined,
          }),
          ...{ replace: true, resetScroll: false, state: true },
        });
      },
      Math.max(0, wroteAtRef.current + Rest - performance.now()),
    );
  };
  const isThere = asked !== undefined && isKnown(asked);
  const look = useEffectEvent(() => {
    const seen = { address: isThere ? asked : undefined, shown };
    const { next, show: wanted } = follow(followingRef.current, seen);
    followingRef.current = next;
    clearTimeout(timerRef.current);
    if (wanted !== undefined) show(wanted);
    const { writing } = next;
    if (writing === undefined || writing === (asked ?? "")) return;
    write(writing);
  });
  useEffect(() => look(), [asked, isThere, shown]);
  useEffect(() => () => clearTimeout(timerRef.current), []);
}
