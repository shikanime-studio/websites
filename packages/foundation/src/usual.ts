import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How long something may take. */
type Wait = Duration.Input;

/** For another app to say where someone allows a thing. */
export const usualBegin: Wait = "15 seconds";
/** For a server, before going by who was here last. */
export const usualUser: Wait = "4 seconds";
/** For a page that is opened out of sight. */
export const usualQuietPage: Wait = "15 seconds";
/** For the server to take one change that waited. */
export const usualDelivery: Wait = "15 seconds";
/** How often it is tried while something waits. */
export const usualSending: Wait = "1 minute";
/** Before an assistant is looked for again: it may start after the app. */
export const usualRetryDelay: Wait = "5 seconds";
/** For how long a page says that something was copied. */
export const usualSaidFor: Wait = "2 seconds";
/** How long opening a page of another app may wait. */
export const usualLeaving: Wait = "1.5 seconds";
/** For how long what was chosen in a search stays pointed at. */
export const usualPointing: Wait = "2.4 seconds";
/** For what a page asks its own server about Boites. */
export const usualBoites: Wait = "20 seconds";
/** For what a page asks its own server about a sortie to plan. */
export const usualPlanning: Wait = "20 seconds";
/** So long before its end a pass is renewed, for a request that begins now. */
export const usualMargin: Wait = "30 seconds";

/** How long the name of an assistant may be. Someone could have made it up. */
export const usualNameLength = 100;

/** What a search shows. Another word finds the rest. */
export const usualFound = 50;

/** How long an app waits for Transfert, in this browser. */
export interface HandoverPatience {
  readonly open: Wait;
  /** On a slow phone, a hundred megabytes take a while to get to its disk. */
  readonly keep: Wait;
  readonly outcomes: Wait;
}
export const usualHandover: HandoverPatience = {
  open: "20 seconds",
  keep: "2 minutes",
  outcomes: "30 seconds",
};

/** How a file is sent again that did not arrive. */
export interface Again {
  /** Doubled each time. */
  readonly pause: Wait;
  readonly times: number;
}
export const usualAgain: Again = { pause: "500 millis", times: 3 };

/** How slow a connection may be, for a file to arrive. */
export interface Slowest {
  readonly bytesPerSecond: number;
  /** For what there is to do besides the bytes. */
  readonly atLeast: Wait;
}
export const usualSlowest: Slowest = {
  bytesPerSecond: 16 * 1024,
  atLeast: "15 seconds",
};

/** How a page stays in reach of assistants elsewhere. */
export interface RoomKeeping {
  /** Often enough that no router forgets the connection. */
  readonly beat: Wait;
  /** A hidden page has its clock slowed down to once a minute. */
  readonly silence: Wait;
  /** Until the next try, which is doubled each time. */
  readonly soonest: Wait;
  readonly latest: Wait;
}
export const usualRoom: RoomKeeping = {
  beat: "45 seconds",
  silence: "3 minutes",
  soonest: "1 second",
  latest: "5 minutes",
};
/** For a page to answer an assistant. Fade may have to develop a photo. */
export const usualAnswer: Wait = "60 seconds";

/** How often a page looks whether the window that it opened is closed. */
export const usualLooks: Duration.Input = "500 millis";
