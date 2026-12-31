import type { ReactNode } from "react";

/** The page of someone: one short column, in the middle of the window. */
export function NarrowPage({ children }: { children: ReactNode }) {
  return (
    <div className="studio-shell studio-shell--narrow my-auto flex flex-col gap-6 py-8">
      {children}
    </div>
  );
}
