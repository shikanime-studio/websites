import type {
  PlanType,
  SortieType,
} from "@shikanime-studio/sorties-sdk/contract";
import {
  CreateSortieInput,
  TokenInput,
  WindowInput,
} from "@shikanime-studio/sorties-sdk/contract";
import { Schema } from "effect";

/**
 * What can be changed without a connection. The server makes the same of each
 * whether it gets it once or twice. A date and files are not here: those need
 * an answer.
 */
export const Change = Schema.Union([
  Schema.TaggedStruct("createSortie", {
    ...CreateSortieInput.fields,
    shareToken: Schema.String,
  }),
  Schema.TaggedStruct("setWindow", WindowInput.fields),
  Schema.TaggedStruct("joinSharedSortie", TokenInput.fields),
  Schema.TaggedStruct("leaveSortie", TokenInput.fields),
]);
export type ChangeType = (typeof Change)["Type"];
type Of<Tag extends ChangeType["_tag"]> = Extract<ChangeType, { _tag: Tag }>;
type Changes = readonly ChangeType[];
/** A sortie that was made on this device. */
export type NewSortie = Of<"createSortie">;

/** The last change of a kind that is about what `isIt` says. */
const lastOf = <Tag extends ChangeType["_tag"]>(
  tag: Tag,
  changes: Changes,
  isIt: (change: Of<Tag>) => boolean = () => true,
): Of<Tag> | undefined =>
  changes
    .filter((change): change is Of<Tag> => change._tag === tag)
    .filter(isIt)
    .at(-1);

/** Whether a change is about a sortie that the server knows. */
export function isAboutSortie(
  change: ChangeType,
  { shareToken }: { shareToken: string },
): boolean {
  switch (change._tag) {
    case "setWindow":
    case "joinSharedSortie":
    case "leaveSortie":
      return change.token === shareToken;
    default:
      return false;
  }
}

/** What to read again once the server has a change. */
export function touchedBy(change: ChangeType): readonly unknown[] {
  switch (change._tag) {
    case "createSortie":
      return ["sorties"];
    case "setWindow":
    case "joinSharedSortie":
    case "leaveSortie":
      return [{ plan: [change.token] }, "sorties"];
  }
}

/** The sorties that only this device knows of, the last one first. */
export const newSorties = (changes: Changes): Of<"createSortie">[] =>
  changes
    .filter(
      (change): change is Of<"createSortie"> => change._tag === "createSortie",
    )
    .reverse();

/*
 * What a page shows is what was read last, with the changes that wait on top.
 * To have a change on top of an answer that has it already changes nothing.
 */

const isMembership = (
  change: ChangeType,
): change is Of<"joinSharedSortie"> | Of<"leaveSortie"> =>
  change._tag === "joinSharedSortie" || change._tag === "leaveSortie";

/** Whether they came or went last, or nothing when neither waits. */
const lastMove = (token: string, changes: Changes) =>
  changes
    .filter(isMembership)
    .filter((change) => change.token === token)
    .at(-1)?._tag;

export const sortiesWith = (
  sorties: readonly SortieType[],
  changes: Changes,
): SortieType[] =>
  sorties.filter(
    ({ shareToken }) => lastMove(shareToken, changes) !== "leaveSortie",
  );

export function planWith(
  token: string,
  plan: PlanType,
  changes: Changes,
): PlanType {
  const window = lastOf(
    "setWindow",
    changes,
    (change) => change.token === token,
  );
  const move = lastMove(token, changes);
  return {
    ...plan,
    ...(window && {
      windowStartsOn: window.windowStartsOn,
      windowDays: window.windowDays,
      durationMinutes: window.durationMinutes,
    }),
    // Who runs a sortie neither joins nor leaves it.
    ...(move && plan.viewer !== "owner"
      ? {
          viewer:
            move === "joinSharedSortie"
              ? ("member" as const)
              : ("visitor" as const),
        }
      : {}),
  };
}
