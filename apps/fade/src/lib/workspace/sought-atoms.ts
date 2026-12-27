import type { EditGroup } from "./workspaces";
import { make } from "effect/reactivity/Atom";

/** A tool, or one slider of it, by the ids they have as data. */
export interface Sought {
  readonly tool: string;
  readonly param?: string;
}

/** A whole group of tools. It has the name of one of them, so not just that. */
export const soughtGroup = (group: EditGroup): string => `group:${group}`;

/**
 * What was searched for and is not found on screen yet. What it names shows
 * itself, takes the focus and clears this.
 */
export const soughtAtom = make<Sought | null>(null);

/** Whether the search is open. */
export const isSearchingAtom = make(false);
