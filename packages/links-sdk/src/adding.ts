import { SortieToken } from "@shikanime-studio/sorties-sdk/invitation";
import { Schema } from "effect";

/**
 * How another app brings something to someone's page of links. It leads there
 * with what to add in the address, and the person says yes in Links itself, so
 * the app needs no permission.
 */

/** What the first page of Links can be asked to add. */
export const AddedSchema = Schema.Struct({
  /** The end of a sortie's link. */
  sortie: SortieToken,
});

/** The page of Links at `site` that asks whether to add this sortie. */
export const addSortiePage = (site: string, sortie: string): string =>
  `${site}/?${new URLSearchParams({ sortie }).toString()}`;
