import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/**
 * What Support decides for itself. A variable of the Worker with the name that
 * stands here changes it, without a change to the code.
 */

export const ticketPolicy = Config.all({
  /** After its last change, whatever its state. Then it is erased. */
  keptFor: Settings.span("TICKET_KEPT_FOR", "365 days"),
  /** What the limits below count in. */
  countedOver: Settings.span("TICKETS_COUNTED_OVER", "1 day"),
  /** How many are opened in that time, by everyone together. */
  mostOpened: Settings.amount("TICKETS_OPENED_MOST", 100),
  /** How much who opened one can write in it in that time. */
  mostWritten: Settings.amount("TICKET_WRITTEN_MOST", 50),
  /** What a list shows. What is closed makes room for the rest. */
  mostShown: Settings.size("TICKETS_SHOWN_MOST", 100),
  /** How long the title of one is, in characters. */
  longestTitle: Settings.size("TICKET_TITLE_LONGEST", 80),
});

/** What the functions for tickets take, each what it needs of it. */
export type TicketPolicy = Config.Success<typeof ticketPolicy>;
