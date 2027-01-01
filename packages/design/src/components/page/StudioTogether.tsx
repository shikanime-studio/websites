import type { CSSProperties, ReactNode } from "react";
import type { Waits } from "../../usual";
import { createContext, use, useMemo } from "react";
import { FilledContext, useFills } from "../../together/filling";
import { ShownContext, useIsShown } from "../../together/shown";
import { useTogether } from "../../together/useTogether";
import { usualWaits } from "../../usual";
import { StudioLoading } from "./StudioLoading";

const WaitsContext = createContext<Waits>(usualWaits);

/** Changes how long the parts inside wait, such as all of a page or an app. */
export function StudioWaits({
  children,
  ...changed
}: Partial<Waits> & { children: ReactNode }) {
  const around = use(WaitsContext);
  const { quiet, stays, patience } = { ...around, ...changed };
  const waits = useMemo(
    () => ({ quiet, stays, patience }),
    [quiet, stays, patience],
  );
  return <WaitsContext value={waits}>{children}</WaitsContext>;
}

type Times = CSSProperties & { "--studio-quiet": string };
const timesOf = ({ quiet }: Waits): Times => ({
  "--studio-quiet": `${quiet}ms`,
});

export interface StudioTogetherProps {
  /** What stands there until all of it is there: a ring, or its outline. */
  waiting?: ReactNode;
  /** Whether what it shows was read. */
  isRead?: boolean;
  children: ReactNode;
}

/**
 * A part of a page that shows once all of it is there: what was read, its
 * pictures that are in sight, and the smaller parts in it. What is there at
 * once shows no outline first, and what takes too long follows by itself.
 */
export function StudioTogether({
  waiting = <StudioLoading />,
  isRead = true,
  children,
}: StudioTogetherProps) {
  const waits = use(WaitsContext);
  const isAroundShown = useIsShown();
  const { filled, isShown, wasServed } = useTogether(isRead, waits);
  return (
    <div
      className="studio-together"
      data-together={isShown ? "shown" : "waiting"}
      style={timesOf(waits)}
    >
      {(!isShown || wasServed) && (
        <div className="studio-together__outline">{waiting}</div>
      )}
      <div className="studio-together__content">
        <ShownContext value={isAroundShown && isShown}>
          <FilledContext value={filled}>{children}</FilledContext>
        </ShownContext>
      </div>
    </div>
  );
}

/** Stands for what would add to a part, and is waited for a while only. */
export function StudioStillComing() {
  useFills("filling");
  return null;
}

/** Stands for what was not read yet, as the `fallback` of a `Suspense`. */
export function StudioNotYet() {
  useFills("answer");
  return <span className="studio-not-yet" hidden />;
}
