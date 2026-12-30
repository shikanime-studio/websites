/**
 * What kind of error it is. Not its `name` where it has a tag: an error can say
 * whose name is taken, and `name` is then that.
 */
export const kindOf = (error: unknown): string => {
  if (
    typeof error === "object" &&
    error !== null &&
    "_tag" in error &&
    typeof error._tag === "string"
  ) {
    return error._tag;
  }
  return error instanceof Error ? error.name : "Unknown";
};
