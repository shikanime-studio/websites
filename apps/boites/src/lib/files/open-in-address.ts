/** The file that is open over the folder, as the address says it. */
export const openInAddress = (search: { open?: unknown }): { open?: string } =>
  search.open === undefined ? {} : { open: String(search.open) };
