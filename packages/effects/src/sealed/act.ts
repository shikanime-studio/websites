import type { ActionRequest } from "../added-action";
import { exportedBy } from "./compile";
import { plainOf } from "./plain";
import { isFunction } from "./reach";
import { attempt, isRecord, Refused } from "./refused";

/**
 * Follows the TypeScript of an action, as `compile.ts` does for an effect. What
 * comes out is not checked yet: the contract does that.
 */

const shapeProblem = (message: string) =>
  new Refused({ kind: "shape", message });

function actionIn(source: string) {
  const { exported: action } = exportedBy(source);
  if (!isRecord(action)) {
    throw shapeProblem('Write "export default EditAction.make({ … })"');
  }
  if ("pixel" in action) {
    throw shapeProblem("This is an effect, which draws. An action has a run");
  }
  const { run, ...declaration } = action;
  if (!isFunction(run)) throw shapeProblem("run must be a function");
  return { declaration, run };
}

/** What an action says of itself. */
export const describe = (source: string): unknown =>
  attempt("shape", () => plainOf(actionIn(source).declaration));

/** What to set on each photo. One that it says nothing of stays as it is. */
export function act(source: string, { photos, sliders }: ActionRequest) {
  const { run } = actionIn(source);
  const given = attempt("failed", () => run({ photos, sliders }));
  if (!Array.isArray(given) || given.length !== photos.length) {
    throw shapeProblem("run must return a list with one entry for each photo");
  }
  const changes: readonly unknown[] = Array.from(given);
  return attempt("shape", () => changes.map((change) => plainOf(change ?? {})));
}
