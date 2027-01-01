import { Settings } from "@shikanime-studio/std";
import { Config, Schema } from "effect";

/** What Sorties decides for itself, each with the variable that changes it. */

const isZone = (zone: string) =>
  Intl.supportedValuesOf("timeZone").includes(zone);
const TimeZone = Schema.String.check(
  Schema.makeFilter((zone) => isZone(zone) || "Expected a time zone"),
);

/**
 * From the first hour that no clock skips or repeats, where summer begins and
 * ends at night, to the last one of a day. So a day always has as many hours to
 * look at as its clock says.
 */
export const dayHours = { minimum: 4, maximum: 23 } as const;
const DayHour = Schema.Int.check(Schema.isBetween(dayHours));
const DayHourFromText = Schema.NumberFromString.pipe(Schema.decodeTo(DayHour));
const dayHour = (name: string, usual: number) =>
  Config.schema(DayHourFromText, name).pipe(
    Config.withDefault(DayHour.make(usual)),
  );

/** An hour has to be a whole number of these. */
const SlotMinutes = Schema.NumberFromString.pipe(
  Schema.decodeTo(Schema.Literals([10, 15, 20, 30, 60])),
);

/**
 * What the pages follow, and the Worker with them. It is read when the app is
 * built, so both always have the same.
 */
export const pagePolicy = Config.all({
  /**
   * How long an answer is kept after its page is left, so that coming back
   * shows it at once. It is then read again behind what is on the screen.
   */
  answersKeptFor: Settings.span("VITE_ANSWERS_KEPT_FOR", "5 minutes"),
  /** For so long an answer is new, and not read again. */
  answersNewFor: Settings.span("VITE_ANSWERS_NEW_FOR", "5 seconds"),
  /** How often a page looks at the clock. */
  clockEvery: Settings.span("VITE_CLOCK_EVERY", "10 seconds"),
  /** As many sorties as can be looked over without a search. */
  fewSorties: Settings.amount("VITE_FEW_SORTIES", 6),
  /** The zone of a sortie before anything says where it is. */
  studioZone: Config.schema(TimeZone, "VITE_STUDIO_ZONE").pipe(
    Config.withDefault("Europe/Paris"),
  ),

  /** Nobody is asked out before this hour. */
  dayStarts: dayHour("VITE_DAY_STARTS", 8),
  /** Nor after this one. */
  dayEnds: dayHour("VITE_DAY_ENDS", 23),
  /** How finely a day is looked at for a free time. */
  slotMinutes: Config.schema(SlotMinutes, "VITE_SLOT_MINUTES").pipe(
    Config.withDefault(30),
  ),
  /** The days to look for a date in that suit most sorties. */
  usualDays: Settings.size("VITE_USUAL_DAYS", 14),
  /** How long most sorties take. */
  usualLength: Settings.span("VITE_USUAL_LENGTH", "2 hours"),
  /** Long enough to walk around, and still found in a busy day. */
  visitLength: Settings.span("VITE_VISIT_LENGTH", "4 hours"),
  /** So that a slip of the finger in the year is noticed: two years. */
  farthestAhead: Settings.span("VITE_FARTHEST_AHEAD", "732 days"),

  /** Long enough to type the next letter. */
  typingPause: Settings.span("VITE_TYPING_PAUSE", "200 millis"),
  /** Then the people that the device knows have to do. */
  peoplePatience: Settings.span("VITE_PEOPLE_PATIENCE", "2 seconds"),
  /** To type the next letter of a place, which others are asked for. */
  placePause: Settings.span("VITE_PLACE_PAUSE", "350 millis"),
  /** Fewer letters than these find places everywhere. */
  placeLetters: Settings.size("VITE_PLACE_LETTERS", 3),

  /** How long the pages wait for what the apps around Sorties say. */
  studioWithin: Settings.span("VITE_STUDIO_WITHIN", "20 seconds"),

  /** How long a device has to find where it is. */
  locatePatience: Settings.span("VITE_LOCATE_PATIENCE", "8 seconds"),
  /** Close enough on a map to tell one entrance from another. */
  closeZoom: Settings.size("VITE_CLOSE_ZOOM", 15),
  /** In meters, near enough to look around for each other. */
  nearMeters: Settings.size("VITE_NEAR_METERS", 150),

  /** The wait before a file is sent again. It doubles each time. */
  uploadPause: Settings.span("VITE_UPLOAD_PAUSE", "500 millis"),
  /** How often a file is sent again. */
  uploadTries: Settings.amount("VITE_UPLOAD_TRIES", 3),
});
export type PagePolicy = Config.Success<typeof pagePolicy>;

/** The times of live positions, which pages and the Worker both go by. */
export const livePolicy = Config.all({
  /**
   * How long a position is shown after it was last sent. A phone that loses its
   * network or runs out of battery never says that it stopped, so this is what
   * takes the position away for certain.
   */
  positionKeptFor: Settings.span("VITE_POSITION_KEPT_FOR", "5 minutes"),
  /** How often a position is sent again while nobody moves, so that it stays. */
  resentEvery: Settings.span("VITE_POSITION_RESENT", "1 minute"),
  /** The least time between two positions of someone who moves. */
  sentEvery: Settings.span("VITE_POSITION_SENT", "2 seconds"),
  /** After this long, people are shown as last seen, and not as there now. */
  recentFor: Settings.span("VITE_POSITION_RECENT", "2 minutes"),
  /** How old a position may be that the device knows already. */
  positionAge: Settings.span("VITE_POSITION_AGE", "5 seconds"),
  /** How often a page says that it is still there. */
  pingEvery: Settings.span("VITE_LIVE_PING", "10 seconds"),
  /** The first wait before a page connects again. */
  connectsAfter: Settings.span("VITE_LIVE_RETRY", "500 millis"),
  /** The longest one. */
  connectsWithin: Settings.span("VITE_LIVE_RETRY_MOST", "5 seconds"),
});
export type LivePolicy = Config.Success<typeof livePolicy>;

/** What only the room of a sortie follows. */
export const roomPolicy = Config.all({
  /** As many as follow one sortie at once. */
  mostPages: Settings.size("LIVE_PAGES_MOST", 200),
  /** How long who is on a sortie is taken to be. */
  seatKeptFor: Settings.span("LIVE_SEAT_KEPT_FOR", "1 minute"),
  /** How often it is looked at who is no longer heard of. */
  lookedEvery: Settings.span("LIVE_LOOKED_EVERY", "10 seconds"),
  /**
   * How long a page can be silent. It says something every ten seconds, but
   * only once a minute while a phone shows something else.
   */
  silentFor: Settings.span("LIVE_SILENT_FOR", "90 seconds"),
  /** How often a page is checked for silence. */
  heardEvery: Settings.span("LIVE_HEARD_EVERY", "15 seconds"),
});
export type RoomPolicy = Config.Success<typeof roomPolicy>;

export const calendarPolicy = Config.all({
  /** How long a calendar is taken to be as it was last read. */
  freshFor: Settings.span("CALENDAR_FRESH_FOR", "10 minutes"),
  /** How many calendars are read at once. */
  readTogether: Settings.size("CALENDARS_TOGETHER", 4),
  /** How long Google has to answer. */
  patience: Settings.span("CALENDAR_PATIENCE", "10 seconds"),
});
export type CalendarPolicy = Config.Success<typeof calendarPolicy>;

export const peoplePolicy = Config.all({
  /** More sorties than anyone looks back on, and still one quick answer. */
  mostLookedAt: Settings.size("SORTIES_LOOKED_AT", 200),
});
export type PeoplePolicy = Config.Success<typeof peoplePolicy>;

export const placesPolicy = Config.all({
  /** How long the search of places has to answer. */
  patience: Settings.span("PLACES_PATIENCE", "5 seconds"),
  /** How many places are offered. */
  mostOffered: Settings.size("PLACES_MOST", 6),
  /** How long browsers keep an answer. */
  keptFor: Settings.span("PLACES_KEPT_FOR", "1 day"),
});
export type PlacesPolicy = Config.Success<typeof placesPolicy>;
