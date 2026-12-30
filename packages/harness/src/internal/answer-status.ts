import { ModelFailed } from "../model";

/** What the answers of providers mean, when they are not what was asked for. */

type Reason = ModelFailed["reason"];

/** Says nothing of what the provider wrote, which may repeat what it was sent. */
export const failedAs = (reason: Reason): ModelFailed =>
  new ModelFailed({ reason, message: `The provider: ${reason}` });

const reasonOf = (status: number): Reason => {
  if (status === 401 || status === 403) return "refused";
  if (status === 402) return "unpaid";
  if (status === 404) return "missing";
  if (status === 413) return "tooLong";
  if (status === 429) return "busy";
  return status >= 500 ? "away" : "broken";
};

/** Why `response` is not what was asked for. */
export const failureOf = ({ status }: Response): ModelFailed =>
  failedAs(reasonOf(status));
