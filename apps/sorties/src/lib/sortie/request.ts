import type { CreateSortieInputType } from "@shikanime-studio/sorties-sdk/contract";
import type { SortieDraft } from "../draft";
import type { PlaceType } from "../place/place";
import { Data, Result } from "effect";

/** It has no title, so there is nothing to make yet. */
export class DraftFaulty extends Data.TaggedError("DraftFaulty") {}

export const hasTitle = ({ title }: Pick<SortieDraft, "title">): boolean =>
  title.trim() !== "";

const NOWHERE: PlaceType = { label: "", lat: null, lon: null };

/** What is kept of a place, or of none. */
export const placeOf = (place: PlaceType | null) => {
  const { label, lat, lon } = place ?? NOWHERE;
  return {
    locationName: label,
    locationAddress: label,
    locationLat: lat ?? undefined,
    locationLng: lon ?? undefined,
  };
};

/** What to ask the server for. The rest is said on the page of the sortie. */
export function readDraft(
  draft: SortieDraft,
  firstDays: NonNullable<SortieDraft["days"]>,
  timezone: string,
): Result.Result<CreateSortieInputType, DraftFaulty> {
  if (!hasTitle(draft)) return Result.fail(new DraftFaulty());
  const { kind, title, photographer, convention, place, days } = draft;
  return Result.succeed({
    kind,
    title,
    description: "",
    ...(kind === "shoot" && photographer
      ? { photographerHandle: photographer.handle }
      : {}),
    window: days ?? firstDays,
    ...placeOf(place),
    timezone: convention?.timezone ?? timezone,
    guests: [],
    convention: convention?.slug,
  });
}
