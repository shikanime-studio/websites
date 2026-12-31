import type {
  Audience,
  SentModule,
} from "@shikanime-studio/fade-sdk/shared-module";

/** Whether the address of a module leads others to it. */
export const hasLink = ({
  shown,
  linked,
}: Pick<SentModule, "linked" | "shown">): boolean =>
  shown !== null || linked !== null;

/**
 * For whom the next version is, until its author says so. Trying one with
 * friends comes before everyone has it.
 */
export const nextAudience = (
  before: Pick<SentModule, "linked" | "shown" | "state"> | undefined,
): Audience =>
  !before ||
  before.linked !== null ||
  (before.shown === null && before.state === "replaced")
    ? "link"
    : "market";
