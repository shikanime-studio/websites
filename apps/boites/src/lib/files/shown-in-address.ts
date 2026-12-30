interface Shown {
  /** The file that is open over the folder. */
  readonly open?: string;
  /** What is looked for, in place of what the folder holds. */
  readonly find?: string;
}

/** What the page of a folder shows, as its address says it. */
export const shownInAddress = ({
  open,
  find,
}: {
  open?: unknown;
  find?: unknown;
}): Shown => ({
  ...(open !== undefined && { open: String(open) }),
  ...(find !== undefined && { find: String(find) }),
});
