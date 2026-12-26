export interface Section {
  id: string;
  label: string;
}

/** The sections of the front page that its header leads to, in their order. */
export const sections = [
  { id: "mission", label: "Mission" },
  { id: "projects", label: "Projects" },
  { id: "ecosystem", label: "Ecosystem" },
  { id: "contact", label: "Contact" },
] as const satisfies readonly Section[];
