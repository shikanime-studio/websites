/**
 * How the apps on TanStack Router move between their pages. It has an entry of
 * its own, so that a site without that router never loads it.
 */
export { type PageAddress, pageOf } from "./address";
export { type AddressChange, movesPage, studioRouterOptions } from "./options";
export { RouterLink } from "./RouterLink";
export { useWindowInAddress } from "./useWindowInAddress";
