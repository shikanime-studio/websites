import { StudioPageLoading } from "../components/page/StudioLoading";

/** What the router says about a change of address. */
export interface AddressChange {
  readonly fromLocation?: unknown;
  readonly pathChanged: boolean;
}

/** Whether to fade from one address to the next. */
export function movesPage(
  { fromLocation, pathChanged }: AddressChange,
  isShownByBrowser: boolean,
): boolean {
  return fromLocation !== undefined && pathChanged && !isShownByBrowser;
}

/**
 * Going back by a swipe, the browser has already slid the page in. It says so
 * on the event that also tells the router, which passes nothing of it on.
 */
let wasSwiped = false;
if (typeof window !== "undefined") {
  window.addEventListener(
    "popstate",
    (event) => {
      wasSwiped = event.hasUAVisualTransition;
    },
    { capture: true },
  );
}

/**
 * Whether the router may move the page to where it belongs. The first page is
 * there before the router: whoever has begun to read it by then stays where
 * they are.
 */
export const placesPage = (isFirst: boolean, scrolled: number): boolean =>
  !isFirst || scrolled === 0;

let isFirstPage = true;
function scrollRestoration(): boolean {
  if (typeof window === "undefined") return true;
  const isFirst = isFirstPage;
  isFirstPage = false;
  return placesPage(isFirst, window.scrollY);
}

/** The options every app's router starts from. */
export const studioRouterOptions = {
  scrollRestoration,
  defaultPreloadStaleTime: 0,
  // A page that takes longer than this gives way to its outline, which then
  // stays long enough to be seen.
  defaultPendingComponent: StudioPageLoading,
  defaultPendingMs: 300,
  defaultPendingMinMs: 300,
  defaultViewTransition: {
    // Not on the first page, and not for a filter or a tab in the address:
    // the page would freeze at every letter typed.
    types: (change: AddressChange): string[] | false => {
      const isShownByBrowser = wasSwiped;
      wasSwiped = false;
      return movesPage(change, isShownByBrowser) ? ["page"] : false;
    },
  },
};
