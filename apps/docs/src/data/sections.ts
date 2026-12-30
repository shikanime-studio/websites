/**
 * The sections of the site, in the order of the navigation bar. Each is a
 * folder of `docs/`, with an `index.md` that opens it.
 */
export const sections = [
  {
    path: "platform",
    label: "Home",
    icon: "M2.5 7.5 8 3l5.5 4.5V13h-4V9.5h-3V13h-4z",
  },
  {
    path: "products",
    label: "Products",
    icon: "M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z",
  },
  {
    path: "design",
    label: "Design",
    icon: "M2.5 2.5h7v7h-7zM9.5 6.5h4v7h-7v-4",
  },
  {
    path: "infrastructure",
    label: "Infrastructure",
    short: "Infra",
    icon: "M2.5 3h11v4h-11zM2.5 9h11v4h-11zM5 5h.01M5 11h.01",
  },
  {
    path: "services",
    label: "Services",
    icon: "M8 2 2.5 5 8 8l5.5-3zM2.5 8 8 11l5.5-3M2.5 11 8 14l5.5-3",
  },
  {
    path: "contributing",
    label: "Contributing",
    short: "Change",
    icon: "M3 13l.5-2.5 7-7 2 2-7 7zM9 5l2 2",
  },
] as const satisfies readonly Section[];

export interface Section {
  path: string;
  label: string;
  /** What fits a tab at the foot of a phone. */
  short?: string;
  /** Drawn in a square of 16. */
  icon: string;
}
