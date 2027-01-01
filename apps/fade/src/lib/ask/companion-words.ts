import type { Companion } from "./companion";

/** What to say of the program on this computer, by how it is. */
export const wordOf = (companion: Companion) => {
  switch (companion._tag) {
    case "Off":
      return "ask.companion.why";
    case "SignedOut":
      return "ask.companion.signedOut";
    case "Away":
      return "ask.companion.away";
    case "Refused":
      return "ask.companion.refused";
    case "TurnedAway":
      return `ask.companion.${companion.reason}` as const;
    case "Here":
      return "ask.companion.here";
  }
};
