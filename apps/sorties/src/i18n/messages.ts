/**
 * Copy lives here, not inline in components, so tone stays one voice and a
 * second language can be added without touching markup.
 */
export const MESSAGES = {
  appName: "Sorties",
  tagline: "Find the evening everyone is free.",

  nav: {
    sorties: "Sorties",
    newSortie: "New sortie",
    signIn: "Sign in",
    signingIn: "Signing in…",
    signOut: "Sign out",
    account: "Account",
  },

  landing: {
    eyebrow: "Plans with friends",
    title: "Find the evening",
    titleAccent: "everyone is free.",
    body:
      "Pick a place, connect a calendar, and see the first hour that actually works for the whole group. One link for everyone, one event at the end.",
    cta: "Start a sortie",
    note: "One studio sign-in. Availability only — never your event titles.",
    step1: "Name the outing and drop a pin.",
    step2: "Everyone connects a calendar.",
    step3: "Pick the slot the grid says is clear.",
    step4: "One event lands in every calendar.",
  },

  home: {
    greeting: "Your sorties",
    empty: "No sorties yet. The first one takes about a minute.",
    emptyCta: "Plan a sortie",
    participants: "people",
    joined: "connected",
    openLink: "Open",
    scheduledFor: "Set for",
    planning: "Still choosing",
  },

  new: {
    title: "New sortie",
    subtitle: "Four answers, then send the link.",
    nameLabel: "What is it?",
    namePlaceholder: "Friday drinks, gallery, ramen",
    placeLabel: "Where?",
    placePlaceholder: "Search a place or paste an address",
    dateLabel: "Which days?",
    dateHint: "The window to search in",
    durationLabel: "How long?",
    noteLabel: "Anything to know?",
    notePlaceholder: "Optional. One line the group should see.",
    peopleLabel: "Who?",
    peoplePlaceholder: "name@example.com, name@example.com",
    peopleHint: "Comma or newline separated. They can also just open the link.",
    submit: "Create and get link",
    submitting: "Creating…",
    locate: "Use my location",
    locating: "Locating…",
  },

  share: {
    with: "with",
    where: "Where",
    when: "When",
    mapOpen: "Open in Maps",
    yourCalendar: "Your calendar",
    connected: "Connected",
    connect: "Connect Google Calendar",
    connectBody:
      "Sorties reads free/busy and writes the one event. It never sees what is on your calendar.",
    reconnecting: "Reconnecting…",
    demoSource: "sample data",
    demoNote:
      "People who have not joined yet show sample data so the plan can be walked through.",
    unknownNote:
      "Someone has joined without a calendar yet. Their availability is unknown, not free — the grid leaves their rows blank until they connect.",
    refresh: "Refresh availability",
    refreshed: "Availability refreshed",
    emptyGrid:
      "No calendar has been connected yet. The grid appears the moment one person connects theirs — until then there is nothing honest to draw.",
    joinTitle: "You are not on the list yet.",
    joinBody: "Join to add your calendar and see when the group is free.",
    join: "Join this sortie",
    joined: "You are on the list.",
    joining: "Joining…",
    signInToJoin: "Continue with Shikanime Studio to join",
    leave: "Leave",
    bestFor: "Best windows",
    bestHint: "First hour that clears for everyone. Earlier first.",
    noWindow:
      "No window clears for everyone in this range. Widen the days or drop someone.",
    nothingToShow:
      "No timings are listed because no calendar has been read yet. Once one person connects theirs, the windows that work appear here.",
    pickThis: "Pick",
    picked: "Picked",
    confirm: "Lock it in and create the event",
    confirming: "Creating the event…",
    cancelPick: "Choose another",
    scheduled: "Locked in",
    scheduledBody: "The event is in every calendar. Anyone can still reopen the grid.",
    addToCalendar: "Add to my Google Calendar",
    openEvent: "Open the event",
    conflictsTitle: "No longer available",
    conflictsBody:
      "These people picked up something since the grid was last read. The plan may need a new slot.",
    conflictAt: "became busy",
    acknowledge: "Got it",
    organizerNote: "You organized this.",
  },

  common: {
    everyDay: "every day",
    half: "min",
    hours: "h",
    today: "Today",
    tomorrow: "Tomorrow",
    free: "free",
    busy: "busy",
    you: "You",
    cancel: "Cancel",
    loading: "Loading…",
    notFoundTitle: "This link goes nowhere.",
    notFoundBody: "The sortie may have been deleted, or the link was mistyped.",
    backHome: "Back to your sorties",
    errorTitle: "Something broke.",
    errorBody: "The page could not finish loading. Try again.",
    retry: "Try again",
    signInTitle: "Continue with Shikanime Studio",
    signInBody:
      "One sign-in for every studio app. Your calendar is connected separately, and only ever read as free or busy.",
    copyLink: "Copy link",
    copied: "Link copied",
    share: "Share",
  },
} as const;

type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<typeof MESSAGES>;

const flatten = (
  node: Record<string, unknown>,
  prefix = "",
): Record<string, string> =>
  Object.entries(node).reduce<Record<string, string>>((flat, [key, value]) => {
    const path = `${prefix}${key}`;
    return typeof value === "string"
      ? { ...flat, [path]: value }
      : { ...flat, ...flatten(value as Record<string, unknown>, `${path}.`) };
  }, {});

/** Flat, dotted catalog in the shape Astryx's provider expects. */
export const CATALOG = Object.fromEntries(
  Object.entries(flatten(MESSAGES)).map(([key, defaultMessage]) => [
    key,
    { defaultMessage },
  ]),
);
