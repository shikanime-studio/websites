import { createContext } from "react";

/** The tool that a section belongs to, so that its title can explain it. */
export const ToolContext = createContext<string | undefined>(undefined);
