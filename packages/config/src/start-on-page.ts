/**
 * Stands in for `@tanstack/react-start` and its `/server` where a component is
 * tested in a browser. Start's own plugin takes the server's half out of what
 * it builds for a page. It needs a whole app, which these tests are not.
 */

interface HalfDone {
  readonly server: (answers: unknown) => HalfDone;
  readonly client: <F>(does: F) => F;
}

const halfDone: HalfDone = { server: () => halfDone, client: (does) => does };

/** What a function does on a page. */
export const createIsomorphicFn = (): HalfDone => halfDone;

export const createClientOnlyFn = <F>(does: F): F => does;

/** Nobody asked for this page. */
export const getRequestHeader = (): undefined => undefined;
