import { Schema } from "effect";

/** What is known of the open photo, one under the other in one panel. */
export const InfoTools = ["info", "camera", "files", "project"] as const;
const isInfo = Schema.is(Schema.Literals(InfoTools));

/** The panel that a tool of the Library is in. */
export const panelOf = (tool: string): string => (isInfo(tool) ? "info" : tool);
