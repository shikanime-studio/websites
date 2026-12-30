/**
 * Stands in for TanStack Start, which this site does not have. The settings of
 * the design system ask it for the cookie of a request, on the server only.
 */
export const createIsomorphicFn = () => ({
  server: () => ({
    client:
      <Value>(run: () => Value) =>
      (): Value | undefined =>
        typeof document === "undefined" ? undefined : run(),
  }),
});

export const getRequestHeader = (): undefined => undefined;
