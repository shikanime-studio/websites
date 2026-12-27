/**
 * The sections of the front page that its header leads to, in their order. The
 * words for each are in `i18n/messages.ts`, under its id.
 */
export const sections = [
  { id: "mission" },
  { id: "ecosystem" },
  { id: "contact" },
] as const satisfies readonly { id: string }[];
