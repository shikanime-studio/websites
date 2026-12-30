import type {
  MyProfileType,
  PlanType,
  SortieType,
} from "@shikanime-studio/sorties-sdk/contract";
import type { SortieStatus } from "./sortie/sortie";
import {
  CreateSortieInput,
  SaveProfileInput,
  StatusInput,
  TokenInput,
  WindowInput,
} from "@shikanime-studio/sorties-sdk/contract";
import { Schema, SchemaTransformation } from "effect";

/** Ids were numbers once, and a change with one may still wait on a device. */
const KeptId = Schema.Union([
  Schema.String,
  Schema.Number.pipe(
    Schema.decodeTo(
      Schema.String,
      SchemaTransformation.transform({ decode: String, encode: Number }),
    ),
  ),
]);

/**
 * What can be changed without a connection. The server makes the same of each
 * whether it gets it once or twice. A date, an invitation and a photo are not
 * here: those need an answer.
 */
export const Change = Schema.Union([
  Schema.TaggedStruct("createSortie", {
    ...CreateSortieInput.fields,
    shareToken: Schema.String,
  }),
  Schema.TaggedStruct("changeSortieStatus", {
    ...StatusInput.fields,
    id: KeptId,
  }),
  Schema.TaggedStruct("setWindow", WindowInput.fields),
  Schema.TaggedStruct("joinSharedSortie", TokenInput.fields),
  Schema.TaggedStruct("leaveSortie", TokenInput.fields),
  Schema.TaggedStruct("saveMyProfile", SaveProfileInput.fields),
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
  { id, shareToken }: { id: string; shareToken: string },
): boolean {
  switch (change._tag) {
    case "changeSortieStatus":
      return change.id === id;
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
    case "changeSortieStatus":
      return [{ sortie: [change.id] }, "sorties"];
    case "setWindow":
    case "joinSharedSortie":
    case "leaveSortie":
      return [{ plan: [change.token] }, "sorties"];
    case "saveMyProfile":
      return ["myProfile"];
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

export const statusWith = (
  { id, status }: { id: string; status: SortieStatus },
  changes: Changes,
): SortieStatus =>
  lastOf("changeSortieStatus", changes, (change) => change.id === id)?.status ??
  status;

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
): SortieType[] => {
  const known = sorties.map((sortie) => ({
    ...sortie,
    status: statusWith(sortie, changes),
  }));
  return known.filter(
    ({ shareToken }) => lastMove(shareToken, changes) !== "leaveSortie",
  );
};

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

export function profileWith(
  profile: MyProfileType,
  changes: Changes,
): MyProfileType {
  const saved = lastOf("saveMyProfile", changes);
  if (!saved) return profile;
  const { _tag, ...fields } = saved;
  return { ...profile, ...fields };
}
