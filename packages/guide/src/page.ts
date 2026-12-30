/** A page of the guide, as an app lists it. Its text comes when it is opened. */
export interface Page {
  /** Where it stands: `guides/export`, or nothing for the first one. */
  readonly path: string;
  readonly title: string;
  /** Its name in a list, which is often shorter. */
  readonly label: string;
  /** Written by the bundler. `Pages.read` is what an app calls. */
  readonly load: () => Promise<{ readonly html: string }>;
}
