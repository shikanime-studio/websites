import type { SpinnerProps } from "@astryxdesign/core/Spinner";
import type { CSSProperties, ReactNode } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useStudioWords } from "../../i18n/words";
import { usualCards, usualRows } from "../../usual";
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

const upTo = (count: number) => Array.from({ length: count }, (_, at) => at);

/** The outline of a list, each of whose rows is as tall as the real ones. */
export function StudioRowsLoading({
  label,
  count = usualRows,
  height,
}: {
  label?: string | undefined;
  count?: number;
  /** In pixels, of one row. */
  height: number;
}) {
  return (
    <StudioWaiting label={label}>
      <div className="studio-rows-loading">
        {upTo(count).map((index) => (
          <Skeleton height={height} index={index} key={index} />
        ))}
      </div>
    </StudioWaiting>
  );
}

export interface StudioCardsLoadingProps {
  label?: string | undefined;
  count?: number;
  /** The shape of their pictures, such as "3 / 2". */
  ratio: string;
  /** For the grid that the cards themselves have. */
  className?: string;
  /** For each card in it, where the grid asks for something. */
  cardClassName?: string;
}

type Shape = CSSProperties & { "--studio-card-ratio": string };

/** The outline of cards with a picture, a name and a line under it. */
export function StudioCardsLoading({
  label,
  count = usualCards,
  ratio,
  className,
  cardClassName = "",
}: StudioCardsLoadingProps) {
  const shape: Shape = { "--studio-card-ratio": ratio };
  return (
    <StudioWaiting label={label}>
      <div className={className} style={shape}>
        {upTo(count).map((index) => (
          <div className={cardClassName} key={index}>
            <div className="studio-card-loading">
              <div className="studio-card-loading__picture">
                <Skeleton height="100%" index={index} />
              </div>
              <Skeleton height={18} index={index} width="60%" />
              <Skeleton height={14} index={index} width="40%" />
            </div>
          </div>
        ))}
      </div>
    </StudioWaiting>
  );
}

/** The outline of a title, a line, what there is to fill in, and a button. */
export function StudioFormLoading({ label }: { label?: string }) {
  return (
    <StudioWaiting label={label}>
      <Skeleton height={36} width="70%" />
      <Skeleton height={16} width="90%" />
      <Skeleton height={160} />
      <Skeleton height={36} />
    </StudioWaiting>
  );
}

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
