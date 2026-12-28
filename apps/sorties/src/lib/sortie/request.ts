import type { CreateSortieInputType } from "../../rpc/contract";
import type { CharacterEntry } from "../cast";
import type { SortieDraft } from "../draft";
import { Data, Result } from "effect";
import { normalizeCast, normalizeCharacters } from "../cast";
import { parseInviteeInput } from "./sharing";

const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

/** Why a draft cannot be sent yet. */
export type DraftProblem = Data.TaggedEnum<{
  /** Told beside each field, see `faultyFields`. */
  Fields: object;
  /** A place was typed, and none was picked from the list. */
  NoPlace: object;
  Guests: { readonly invalid: readonly string[] };
}>;

const Problem = Data.taggedEnum<DraftProblem>();

/** Who is asked for a shoot: by their page, or else by their address. */
export function photographerOf(
  draft: Pick<SortieDraft, "kind" | "photographer" | "photographerEmail">,
) {
  if (draft.kind !== "shoot") return {};
  if (draft.photographer) {
    return { photographerHandle: draft.photographer.handle };
  }
  const email = draft.photographerEmail.trim();
  return email === "" ? {} : { photographerEmail: email };
}

/** The fields that cannot stay as they are. */
export function faultyFields(draft: SortieDraft) {
  const { photographerEmail: email } = photographerOf(draft);
  return {
    title: draft.title.trim() === "",
    photographerEmail: email !== undefined && !EMAIL.test(email),
  };
}

/** One line to search and list a shoot by. */
const lineOf = (characters: readonly CharacterEntry[]): string =>
  characters
    .map(({ name, series }) => (series ? `${name} — ${series}` : name))
    .join(", ")
    .slice(0, 120);

/** Only a shoot has characters and a cast. */
const peopleOf = ({ kind, characters, cast }: SortieDraft) =>
  kind === "shoot"
    ? {
        characters: normalizeCharacters([...characters]),
        cast: normalizeCast([...cast]),
      }
    : { characters: [], cast: [] };

const NOWHERE = { label: "", lat: null, lon: null };

/** What is kept of a place, or of none. */
export const placeOf = (location: SortieDraft["location"]) => {
  const { label, lat, lon } = location.place ?? NOWHERE;
  return {
    locationName: label,
    locationQuery: label,
    locationLat: lat ?? undefined,
    locationLng: lon ?? undefined,
  };
};

/** A date, to the minute, or days to find one in. */
const whenOf = (
  { knowsDate, date }: SortieDraft,
  days: NonNullable<SortieDraft["days"]>,
) =>
  knowsDate
    ? { shootingDate: date?.slice(0, 16) || undefined }
    : { window: days };

/** Something was typed, and no place was picked for it. */
export const isUnpicked = ({ text, place }: SortieDraft["location"]) =>
  text.trim() !== "" && !place;

/** What to ask the server for, or the first thing to correct before that. */
export function readDraft(
  draft: SortieDraft,
  days: NonNullable<SortieDraft["days"]>,
  timezone: string,
): Result.Result<CreateSortieInputType, DraftProblem> {
  const faults = faultyFields(draft);
  if (faults.title || faults.photographerEmail) {
    return Result.fail(Problem.Fields());
  }
  if (isUnpicked(draft.location)) return Result.fail(Problem.NoPlace());
  const { invitees, invalid } = parseInviteeInput(draft.guests);
  if (invalid.length > 0) return Result.fail(Problem.Guests({ invalid }));

  const { characters, cast } = peopleOf(draft);
  return Result.succeed({
    kind: draft.kind,
    title: draft.title,
    description: draft.description,
    ...photographerOf(draft),
    characterName: lineOf(characters),
    characters,
    cast,
    ...whenOf(draft, days),
    ...placeOf(draft.location),
    timezone: draft.convention?.timezone ?? timezone,
    invitees,
    convention: draft.convention?.slug,
  });
}
