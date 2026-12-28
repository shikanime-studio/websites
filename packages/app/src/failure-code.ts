const Code = /^\w[\w-]{0,63}$/;

/**
 * Why a sign-in failed, from the address. Anyone can write an address, so
 * whatever is not a code is left out: the page would say it as its own.
 */
export function failureCode(search: object): string | undefined {
  const error = "error" in search ? search.error : undefined;
  return typeof error === "string" && Code.test(error) ? error : undefined;
}

/** The page of every app that says so. */
export const signInFailedPage = "/sign-in-failed";
