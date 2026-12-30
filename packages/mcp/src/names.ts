import type { ToolApp } from "./apps";

/** What an assistant calls a tool: many apps can list or show something. */
export const nameOf = (app: ToolApp, tool: string): string => `${app}_${tool}`;
