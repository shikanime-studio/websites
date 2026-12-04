import { CATALOG, MESSAGES } from "./messages";

export type { MessageKey } from "./messages";
export { CATALOG, MESSAGES };

/** The one catalog this app ships. A second language is another file. */
export const MESSAGES_BY_LOCALE = { en: CATALOG };
