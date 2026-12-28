import type { ReactNode } from "react";

/** Something on show: its pictures, and under them what it is. */
export function Card({ children }: { children?: ReactNode }) {
  return <div className="flex w-full flex-col gap-3">{children}</div>;
}
