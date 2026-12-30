import type { ReactNode } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StudioWaiting } from "@shikanime-studio/design";

interface PanelProps {
  /** The engraved line on top: what this panel is. */
  label: string;
  /** Null until it is known. */
  title: string | null;
  children?: ReactNode;
}

/**
 * The one panel of a page, on the drawing board. It hangs from the top: in the
 * middle, its title would move with all that comes in below it.
 */
export function Panel({ label, title, children }: PanelProps) {
  return (
    <div className="studio-shell py-6 sm:py-20">
      <section className="border-border bg-body mx-auto flex w-full max-w-lg flex-col border">
        <p className="studio-label border-border border-b px-4 py-3 sm:px-6">
          {label}
        </p>
        <div className="flex flex-col gap-5 p-4 sm:p-8">
          {title === null ? (
            <PanelLoading />
          ) : (
            <>
              <h1 className="studio-title">{title}</h1>
              {children}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/** The outline of a title, a line, files, and what to press. */
function PanelLoading() {
  return (
    <StudioWaiting>
      <Skeleton height={36} width="70%" />
      <Skeleton height={16} width="90%" />
      <Skeleton height={160} />
      <Skeleton height={36} radius={2} />
    </StudioWaiting>
  );
}
