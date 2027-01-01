/** Written by `vite.ts`, from the pages that the app names there. */
declare module "virtual:guide" {
  const pages: readonly import("./page").Written[];
  export default pages;
  /** What the pages say, by the language that they are written in. */
  export const said: Readonly<
    Record<
      string,
      () => Promise<{ readonly default: readonly import("./page").Said[] }>
    >
  >;
}
