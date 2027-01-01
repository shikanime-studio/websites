/**
 * How a workspace looked when one was last there: its page once more, with what
 * was drawn on it. Nothing in it does anything.
 */
export interface DeskCopy {
  readonly element: HTMLElement;
  readonly width: number;
  readonly height: number;
  /** Scrolls what is in it to where it was, once it is on a page. */
  readonly settle: () => void;
}

type Drawn = HTMLCanvasElement | HTMLImageElement | HTMLVideoElement;

const isDrawn = (element: Element): element is Drawn =>
  element instanceof HTMLCanvasElement ||
  element instanceof HTMLImageElement ||
  element instanceof HTMLVideoElement;

/** What marks the page of the workspace in sight, with its id. */
export const DeskAttribute = "data-desk";

/** What would be one with the page that it is from, such as a group's name. */
const OwnNames = ["id", "name", "for", "tabindex", "autofocus", DeskAttribute];

/** What loads or runs by itself, and what lies over the page while it is open. */
const LeftOut = "iframe, script, dialog, [popover]";

/** A picture of it in the size that it is seen in, in place of its copy. */
function draw(from: Drawn, copy: Element) {
  const { width, height } = from.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  for (const { name, value } of copy.attributes) {
    if (name === "class" || name === "style") canvas.setAttribute(name, value);
  }
  const natural = from instanceof HTMLImageElement && from.naturalWidth;
  const [wide, high] = natural
    ? [natural, from.naturalHeight]
    : from instanceof HTMLCanvasElement
      ? [from.width, from.height]
      : [width, height];
  const scale = Math.min(1, Math.max(width / wide, height / high) || 0);
  canvas.width = Math.round(wide * scale);
  canvas.height = Math.round(high * scale);
  if (canvas.width > 0 && canvas.height > 0) {
    canvas.getContext("2d")?.drawImage(from, 0, 0, canvas.width, canvas.height);
  }
  copy.replaceWith(canvas);
}

/** A page as it is now. It no longer changes with the one that it is of. */
export function copyPage(page: HTMLElement): DeskCopy {
  const element = document.createElement("div");
  const root = page.cloneNode(true);
  element.appendChild(root);
  const { width, height } = page.getBoundingClientRect();
  const copied = [...element.querySelectorAll("*")];
  const scrolled: (() => void)[] = [];
  for (const [at, from] of [page, ...page.querySelectorAll("*")].entries()) {
    const copy = copied[at];
    if (!copy) continue;
    for (const name of OwnNames) copy.removeAttribute(name);
    const { scrollTop, scrollLeft } = from;
    if (scrollTop > 0 || scrollLeft > 0) {
      scrolled.push(() => copy.scrollTo(scrollLeft, scrollTop));
    }
    if (isDrawn(from)) draw(from, copy);
  }
  for (const one of element.querySelectorAll(LeftOut)) one.remove();
  if (root instanceof HTMLElement) {
    Object.assign(root.style, { width: `${width}px`, height: `${height}px` });
  }
  const settle = () => scrolled.forEach((scroll) => scroll());
  return { element, width, height, settle };
}

/** Only as long as the page is there, as it can't keep a picture of itself. */
const copies = new Map<string, DeskCopy>();

export const copyOf = (id: string): DeskCopy | undefined => copies.get(id);

/** Keeps how the workspace in sight looks, before one leaves it. */
export function copyInSight() {
  const page = document.querySelector(`[${DeskAttribute}]`);
  const id = page?.getAttribute(DeskAttribute);
  if (id && page instanceof HTMLElement) copies.set(id, copyPage(page));
}

/** Forgets those of workspaces that are closed. */
export function keepCopies(ids: { readonly has: (id: string) => boolean }) {
  for (const id of copies.keys()) if (!ids.has(id)) copies.delete(id);
}
