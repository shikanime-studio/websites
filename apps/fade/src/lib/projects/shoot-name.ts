/**
 * The day of a shoot, to call a project after it when no folder gives a name:
 * that of its first photo, or today without any.
 */
export const shootDay = (
  files: readonly Pick<File, "lastModified">[],
  now: number,
): Date =>
  new Date(
    files.reduce(
      (first, { lastModified }) => Math.min(first, lastModified),
      now,
    ),
  );

/** As people write a day in their language. */
export const shootName = (day: Date, tag: string): string =>
  day.toLocaleDateString(tag, { dateStyle: "long" });
