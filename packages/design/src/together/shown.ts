import { createContext, use } from "react";

export const ShownContext = createContext(true);

/** Whether the parts around show. Nothing in a hidden one takes the focus. */
export const useIsShown = (): boolean => use(ShownContext);
