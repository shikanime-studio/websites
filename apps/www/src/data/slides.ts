export interface Slide {
  id: string;
  label: string;
}

/** The slides of the front page, from top to bottom. */
export const slides = [
  { id: "manifesto", label: "Manifesto" },
  { id: "mission", label: "Mission" },
  { id: "projects", label: "Projects" },
  { id: "ecosystem", label: "Ecosystem" },
  { id: "contact", label: "Contact" },
] as const satisfies readonly Slide[];

/** A slide's place, as the panel shows it: `02 / 05`. */
export function counter(index: number, total: number = slides.length): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(index + 1)} / ${pad(total)}`;
}

/** The slide a key leads to, or `undefined` when the key is not ours. */
export function slideAfterKey(
  key: string,
  index: number,
  total: number = slides.length,
): number | undefined {
  switch (key) {
    case "ArrowDown":
    case "PageDown":
    case " ":
      return Math.min(index + 1, total - 1);
    case "ArrowUp":
    case "PageUp":
      return Math.max(index - 1, 0);
    case "Home":
    case "r":
      return 0;
    case "End":
      return total - 1;
    default:
      return undefined;
  }
}
