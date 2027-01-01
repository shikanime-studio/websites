import type { SpinnerProps } from "@astryxdesign/core/Spinner";
import type { ReactNode } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useStudioWords } from "../../i18n/words";
import { PageShell } from "./PageShell";

/**
 * A part of a page whose shape is not known yet: a photo, a tool, an answer.
 * Give it to `Suspense` as its fallback. It shows after a moment only.
 */
export function StudioLoading({
  label,
  size = "md",
  shade = "subtle",
}: {
  /** What is loading, when it can be told. */
  label?: string | undefined;
  size?: SpinnerProps["size"];
  shade?: SpinnerProps["shade"];
}) {
  const words = useStudioWords();
  return (
    <div className="studio-loading">
      <Spinner aria-label={label ?? words.loading} shade={shade} size={size} />
    </div>
  );
}

/** Says that the outlines in it, made of `Skeleton`, are loading. */
export function StudioWaiting({
  label,
  children,
}: {
  label?: string | undefined;
  children: ReactNode;
}) {
  const words = useStudioWords();
  return (
    <div
      aria-label={label ?? words.loading}
      className="studio-waiting"
      role="status"
    >
      {children}
    </div>
  );
}

/** The outline of one panel or form, as tall as what takes its place. */
export function StudioBlockLoading({
  label,
  height,
}: {
  label?: string | undefined;
  /** In pixels. */
  height: number;
}) {
  return (
    <StudioWaiting label={label}>
      <Skeleton height={height} />
    </StudioWaiting>
  );
}

const PANELS = [0, 1, 2] as const;

/** The outline of panels, under a title that is there already. */
export function StudioContentLoading({ label }: { label?: string }) {
  return (
    <StudioWaiting label={label}>
      {PANELS.map((index) => (
        <Skeleton height={120} index={index} key={index} />
      ))}
    </StudioWaiting>
  );
}

/** The outline of a whole page: a label, a title, a line, and panels. */
export function StudioPageLoading({ label }: { label?: string }) {
  return (
    <PageShell>
      <StudioWaiting label={label}>
        <div className="studio-page__header">
          <Skeleton height={14} width={96} />
          <Skeleton height={40} width="min(100%, 20rem)" />
          <Skeleton height={16} width="min(100%, 32rem)" />
        </div>
        {PANELS.map((index) => (
          <Skeleton height={120} index={index} key={index} />
        ))}
      </StudioWaiting>
    </PageShell>
  );
}
