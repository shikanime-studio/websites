import { Messages } from "@shikanime-studio/companion";
import { Settings } from "@shikanime-studio/std";
import { Config, Schema, SchemaGetter } from "effect";

/** What Fade decides for itself, each with the variable that changes it. */

/** How long something rests before Fade goes on, so that it isn't done twice. */
const restPolicy = Config.all({
  /** Edits are kept once they rest, and that is one step to undo. */
  edits: Settings.span("VITE_EDITS_REST", "500 millis"),
  /** Edits become a version when nothing was changed for this long. */
  version: Settings.span("VITE_VERSION_REST", "3 minutes"),
  /** Drawing takes seconds of the graphics card, so not while someone edits. */
  sidecars: Settings.span("VITE_SIDECARS_REST", "5 seconds"),
  /** Whoever is typing pauses this long now and then. */
  typing: Settings.span("VITE_TYPING_REST", "400 millis"),
  /** Whoever writes an effect pauses this long before it goes to Boites. */
  modules: Settings.span("VITE_MODULES_REST", "2 seconds"),
  /** Several changes of a project in a row go to Boites together. */
  box: Settings.span("VITE_BOX_REST", "1 second"),
  /** Where someone is in a project is kept, once they stay there. */
  project: Settings.span("VITE_PROJECT_REST", "1 second"),
  /** A photo gets stars, then a flag: both go in the file at once. */
  ratings: Settings.span("VITE_RATINGS_REST", "1 second"),
  /** While a slider is dragged, only the photo itself is drawn. */
  previews: Settings.span("VITE_PREVIEWS_REST", "300 millis"),
  /** Who only passes by a module doesn't wait for a drawing of it. */
  cards: Settings.span("VITE_CARDS_REST", "300 millis"),
  /** Browsers refuse changes of the address when there are too many. */
  address: Settings.span("VITE_ADDRESS_REST", "250 millis"),
  /** So that nothing happens for all that a mouse only passes. */
  pointer: Settings.span("VITE_POINTER_REST", "150 millis"),
  /** The same for a step, whose area then shows on the photo. */
  step: Settings.span("VITE_STEP_REST", "200 millis"),
  /** Most drawings are done by then, and a sign for each would flicker. */
  drawing: Settings.span("VITE_DRAWING_REST", "200 millis"),
  /** A panel that is pulled at changes the size of the photo all the time. */
  room: Settings.span("VITE_ROOM_REST", "150 millis"),
  /** How long a finger stays before it means more than a tap. */
  finger: Settings.span("VITE_FINGER_REST", "450 millis"),
  /** The search gives the focus back as it closes. What it found comes after. */
  search: Settings.span("VITE_SEARCH_REST", "50 millis"),
  /** A file in a watched folder that stays as it is for so long is whole. */
  arrival: Settings.span("VITE_ARRIVAL_REST", "1 second"),
});

/** How often Fade looks again, while nothing tells it that something changed. */
const roundPolicy = Config.all({
  /** For what others did in a project. */
  box: Settings.span("VITE_BOX_ROUND", "30 seconds"),
  /** For modules of other devices. New ones are rare. */
  modules: Settings.span("VITE_MODULES_ROUND", "5 minutes"),
  /** Files that could not be sent are tried again. */
  waiting: Settings.span("VITE_WAITING_ROUND", "30 seconds"),
  /** For devices that were opened in the meantime. */
  devices: Settings.span("VITE_DEVICES_ROUND", "5 seconds"),
  /** For the program with the assistants of this computer. */
  companion: Settings.span("VITE_COMPANION_ROUND", "2 seconds"),
  /** What Fade notes about itself, while someone looks at it. */
  record: Settings.span("VITE_RECORD_ROUND", "500 millis"),
  /** For work that hangs, as that says nothing. */
  stuck: Settings.span("VITE_STUCK_ROUND", "5 seconds"),
});

/** How long something is kept that nobody looks at any more. */
const keptPolicy = Config.all({
  /** Thumbnails are small and take long to make. For who scrolls back. */
  thumbnails: Settings.span("VITE_THUMBNAILS_KEPT", "5 minutes"),
  /** What a planned change does to a photo. */
  planned: Settings.span("VITE_PLANNED_KEPT", "1 minute"),
  /** The maps of people are small too, and take long to make. */
  people: Settings.span("VITE_PEOPLE_KEPT", "5 minutes"),
  /** A drawing that is under way still needs the pictures before. */
  backdrops: Settings.span("VITE_BACKDROPS_KEPT", "10 seconds"),
  /** What someone may do in a project. It changes seldom. */
  role: Settings.span("VITE_ROLE_KEPT", "5 minutes"),
  /** An answer of Fade's server, after its page is left. */
  answers: Settings.span("VITE_ANSWERS_KEPT", "5 minutes"),
  /** How old one is before it is read again behind what is shown. */
  answersFresh: Settings.span("VITE_ANSWERS_FRESH", "5 seconds"),
  /** The same for the marketplace, which changes seldom. */
  marketFresh: Settings.span("VITE_MARKET_FRESH", "1 minute"),
  /** The area of a step on the photo, once that has changed. */
  glance: Settings.span("VITE_GLANCE_KEPT", "1500 millis"),
});

/** How long something may take before Fade says that it doesn't work. */
const withinPolicy = Config.all({
  /** Trying a feature. A graphics card can take a while to start. */
  feature: Settings.span("VITE_FEATURE_WITHIN", "1 minute"),
  /** The first drawing with an effect, on a slow one. */
  effect: Settings.span("VITE_EFFECT_WITHIN", "20 seconds"),
  /** Boites, when asked for the place of someone's files. */
  place: Settings.span("VITE_PLACE_WITHIN", "20 seconds"),
  sorties: Settings.span("VITE_SORTIES_WITHIN", "20 seconds"),
  /** Fade waits for Sorties, which waits for Transfert. */
  sending: Settings.span("VITE_SENDING_WITHIN", "45 seconds"),
  sent: Settings.span("VITE_SENT_WITHIN", "30 seconds"),
  /** Whether Fade may use another app, which Accounts says. */
  access: Settings.span("VITE_ACCESS_WITHIN", "20 seconds"),
  /** Making, emailing or ending a link, where Fade waits for Transfert. */
  link: Settings.span("VITE_LINK_WITHIN", "30 seconds"),
});

/** The longest side of pictures that Fade makes of a photo, in pixels. */
const edgePolicy = Config.all({
  /**
   * Of the page, and as many more as the screen has for each: a square in the
   * grid of photos, which a photo fills with its short side.
   */
  thumbnail: Settings.size("VITE_THUMBNAIL_EDGE", 330),
  /**
   * How large effects are drawn that go by pixels, before they are made as small
   * as they show. Never larger than the photo is, so this is as in a file.
   */
  finest: Settings.size("VITE_FINEST_EDGE", 16_384),
  /** The same for the many small pictures of one photo, after each edit. */
  finestSmall: Settings.size("VITE_FINEST_SMALL_EDGE", 2048),
  /** The photo on screen where it can't be drawn. */
  plain: Settings.size("VITE_PLAIN_EDGE", 2048),
  /** As large as a screen shows it, where a whole photo would be too much. */
  small: Settings.size("VITE_SMALL_EDGE", 1024),
  /** What a step does. Small enough to be drawn in between frames. */
  step: Settings.size("VITE_STEP_EDGE", 216),
  /** A third of a phone, in pixels of the page like a thumbnail. */
  preset: Settings.size("VITE_PRESET_EDGE", 210),
  /** Photos in a row, before and after what is planned. */
  planned: Settings.size("VITE_PLANNED_EDGE", 480),
  /** As wide as a card, or the page of a module, has room for. */
  card: Settings.size("VITE_CARD_EDGE", 640),
  page: Settings.size("VITE_PAGE_EDGE", 1600),
  /** The photos on the card of a project. */
  cover: Settings.size("VITE_COVER_EDGE", 720),
  /** Sharp behind a photo that fills a large screen, and small to keep. */
  backdrop: Settings.size("VITE_BACKDROP_EDGE", 4096),
  /** The logo of a watermark, as it is kept. */
  logo: Settings.size("VITE_LOGO_EDGE", 2048),
  /** The photo that a watermark is drawn for: one up close is far larger. */
  watermark: Settings.size("VITE_WATERMARK_EDGE", 4096),
  /** Enough to see people in the back, and a small part of a large photo. */
  people: Settings.size("VITE_PEOPLE_EDGE", 2048),
  /** Enough to see whether eyes in a group are open. */
  check: Settings.size("VITE_CHECK_EDGE", 2048),
  /** Enough for a small spot on a face that fills a tenth of the photo. */
  spots: Settings.size("VITE_SPOTS_EDGE", 3072),
  /** Large enough to tell colors apart, and small to even out noise. */
  colors: Settings.size("VITE_COLORS_EDGE", 1024),
  /** Enough to see the color of a face that is small in the photo. */
  skin: Settings.size("VITE_SKIN_EDGE", 512),
  /** Enough to see along which lines walls and horizons go. */
  lines: Settings.size("VITE_LINES_EDGE", 640),
  /** Light is the same in a small picture, and it is drawn many times. */
  light: Settings.size("VITE_LIGHT_EDGE", 128),
});

/** How much is done at once, or how often in a row. */
const effortPolicy = Config.all({
  /**
   * Photos decoded at once. One of 45 megapixels takes 180 MB while it is, so a
   * phone has no room for many.
   */
  decoded: Settings.size("VITE_DECODED_TOGETHER", 3),
  /** Bytes that tell the type of a file: up to the maker in a TIFF. */
  firstBytes: Settings.size("VITE_FIRST_BYTES", 64 * 1024),
  /** Files opened at once to tell their type. */
  opened: Settings.size("VITE_OPENED_TOGETHER", 16),
  /** Photos looked at once for stars, each with the files beside it. */
  rated: Settings.size("VITE_RATED_TOGETHER", 8),
  /**
   * Bytes of a photo that is changed in its place: it is in memory a few times
   * over then. What is said of a larger one goes beside it.
   */
  written: Settings.size("VITE_WRITTEN_BYTES", 192 * 1024 * 1024),
  /** How often a change is made again that another device overtook. */
  overtaken: Settings.amount("VITE_OVERTAKEN_TRIES", 5),
  /** So many tries of the others that fail are not just a bad moment. */
  missed: Settings.size("VITE_MISSED_TRIES", 4),
});

/** What Fade remembers of itself, for who looks why something went wrong. */
export const recordPolicy = Config.all({
  /** Older ones are forgotten, as one that repeats can go on for hours. */
  troubles: Settings.size("VITE_TROUBLES_KEPT", 50),
  /** Enough for a median, and to forget how it was a while ago. */
  times: Settings.size("VITE_TIMES_KEPT", 100),
  drags: Settings.size("VITE_DRAGS_KEPT", 20),
  /** Of a drag, as many frames as there is room to draw. */
  gaps: Settings.size("VITE_GAPS_KEPT", 120),
  /** A folder that opens asks for hundreds in a minute. */
  past: Settings.size("VITE_PAST_KEPT", 500),
  /** Longer than a large photo takes on a slow phone: that work hangs. */
  stuckAfter: Settings.span("VITE_STUCK_AFTER", "20 seconds"),
  /** Fewer frames a second than this look like a row of pictures. */
  fewestFrames: Settings.size("VITE_FEWEST_FRAMES", 20),
});
export type RecordPolicy = Config.Success<typeof recordPolicy>;

const ModelsFromText = Schema.String.pipe(
  Schema.decodeTo(Schema.Array(Schema.NonEmptyString), {
    decode: SchemaGetter.split(),
    encode: SchemaGetter.transform((models) => models.join(",")),
  }),
);

/** How parts of photos are filled by a model. */
export const fillPolicy = Config.all({
  /** Longest side of what is sent, and of what comes back, in pixels. */
  longEdge: Settings.size("VITE_FILL_EDGE", 1024),
  /** What providers call a picture of that size. */
  size: Config.String("VITE_FILL_SIZE").pipe(Config.withDefault("1K")),
  /** How much around the painted part is sent, by the longer side of that. */
  around: Settings.share("VITE_FILL_AROUND", 0.5),
  /** The same at the least, by the height of the photo. */
  leastAround: Settings.share("VITE_FILL_LEAST_AROUND", 0.08),
  /**
   * The models to begin with. The first one that is there is taken. These
   * change a picture for a cent or a few.
   */
  models: Config.schema(ModelsFromText, "VITE_FILL_MODELS").pipe(
    Config.withDefault([
      "black-forest-labs/flux-3-image-klein",
      "google/gemini-2.5-flash-image",
    ]),
  ),
  /** How much wider or higher than asked for an answer can be, of its size. */
  otherShape: Settings.share("VITE_FILL_OTHER_SHAPE", 0.1),
  /** By how much colors are moved at most to meet those around, up to 255. */
  mostShift: Settings.amount("VITE_FILL_MOST_SHIFT", 24),
  /** After that it is given up. */
  patience: Settings.span("VITE_FILL_WITHIN", "4 minutes"),
  /** Of the JPEG that is sent, and of the one that is kept. */
  quality: Settings.share("VITE_FILL_QUALITY", 0.95),
});
export type FillPolicy = Config.Success<typeof fillPolicy>;

/** Where one scene of a shoot ends and the next one starts. */
const scenesPolicy = Config.all({
  /** Nobody gets to another place, or into other clothes, in less. */
  never: Settings.span("VITE_SCENE_NEVER_AFTER", "90 seconds"),
  /** Without a look at the photos. Changing a lens takes a few minutes. */
  unseen: Settings.span("VITE_SCENE_UNSEEN_AFTER", "8 minutes"),
  /** Even at the same place, it is something else by then. */
  always: Settings.span("VITE_SCENE_ALWAYS_AFTER", "25 minutes"),
  /** The least of two photos that is alike at the same place. */
  alike: Settings.share("VITE_SCENE_ALIKE", 0.5),
  /** How far the colors of the same thing can be apart. */
  color: Settings.share("VITE_SCENE_SAME_COLOR", 0.12),
  /** The same for its brightness, by how bright the whole photo is. */
  brightness: Settings.share("VITE_SCENE_SAME_LIGHT", 0.25),
});

/** How photos are straightened and cropped by themselves. */
const autocropPolicy = Config.all({
  /** In degrees. Who leans the camera further does it on purpose. */
  mostTilt: Settings.amount("VITE_CROP_MOST_TILT", 8),
  /** The shortest line that says so, as a part of the longest side. */
  shortestLine: Settings.share("VITE_CROP_SHORTEST_LINE", 0.06),
  /** How much has to speak for it: one line across the photo is 1. */
  leastLines: Settings.share("VITE_CROP_LEAST_LINES", 0.2),
  /** How much more has to speak for walls that lean in than for none. */
  leastGain: Settings.share("VITE_CROP_LEAST_GAIN", 0.15),
  /** Who is smaller than so much of the largest person only walks by. */
  leastPerson: Settings.share("VITE_CROP_LEAST_PERSON", 0.25),
  /** Around people, as a part of the longer side of what they take. */
  air: Settings.share("VITE_CROP_AIR", 0.06),
  /** What is left of each side at least, or too few pixels would be. */
  leastSide: Settings.share("VITE_CROP_LEAST_SIDE", 0.25),
});
export type AutocropPolicy = Config.Success<typeof autocropPolicy>;

/** Bringing the skin of a body to the color of its face. */
const bodyTonePolicy = Config.all({
  /** Less skin than so much of the photo says too little of its color. */
  leastSkin: Settings.share("VITE_BODY_TONE_LEAST_SKIN", 0.001),
  /**
   * How far its brightness goes to that of the face. A body is a little darker
   * in most light, and would look cut out without it.
   */
  brightness: Settings.share("VITE_BODY_TONE_BRIGHTNESS", 0.7),
  /** A difference that no one sees. */
  nearEnough: Settings.share("VITE_BODY_TONE_NEAR_ENOUGH", 0.01),
});
export type BodyTonePolicy = Config.Success<typeof bodyTonePolicy>;

/** What the assistant in the page may do for one ask. */
const askPolicy = Config.all({
  /** Longest side of a picture that people add, in pixels. */
  edge: Settings.size("VITE_ASK_EDGE", 1024),
  /** Of the JPEG that it is sent as. */
  quality: Settings.share("VITE_ASK_QUALITY", 0.85),
  /** Pictures with one ask. Each is sent again with every later one. */
  mostPictures: Settings.size("VITE_ASK_PICTURES", 4),
  /**
   * How often a model at a provider is asked. It may have to look for a photo,
   * look at it, edit it and look again, and each time can cost money.
   */
  mostRounds: Settings.size("VITE_ASK_ROUNDS", 12),
  /** Skills that people add themselves. */
  mostSkills: Settings.size("VITE_ASK_SKILLS", 20),
  /** In signs. */
  longestSkill: Settings.size("VITE_ASK_SKILL_LONGEST", 20_000),
  /** In bytes, before it is read: a letter takes up to four. */
  largestSkillFile: Settings.size("VITE_ASK_SKILL_FILE_LARGEST", 88_000),
});

/** Modules that run as JavaScript, sealed off. */
const livePolicy = Config.all({
  /** How often one says that it is still there. */
  beat: Settings.span("VITE_LIVE_BEAT", "2 seconds"),
  /** How long one may be silent. A slow phone takes a while to start it. */
  patience: Settings.span("VITE_LIVE_PATIENCE", "20 seconds"),
  /** How long one has to start and show something before it is added. */
  trial: Settings.span("VITE_LIVE_TRIAL", "30 seconds"),
  /** Before a question takes an answer: it may come up under a finger. */
  calm: Settings.span("VITE_LIVE_CALM", "700 millis"),
  /** Longest side of the photo that one sees, in pixels. */
  edge: Settings.size("VITE_LIVE_EDGE", 1024),
  /** What one may keep of its own, and get from an address, in signs. */
  longestText: Settings.size("VITE_LIVE_LONGEST", 1_000_000),
  /** How long an address, or a tool of one, has to answer. */
  within: Settings.span("VITE_LIVE_WITHIN", "30 seconds"),
  /** What a tool of one may tell an assistant, in signs. */
  longestAnswer: Settings.size("VITE_LIVE_LONGEST_ANSWER", 10_000),
});

/** Grading by a drag on the photo. */
const pullPolicy = Config.all({
  /** Pixels of the page that take a value from nothing to all of it. */
  reach: Settings.size("VITE_PULL_REACH", 240),
});

/** The photos that come from a camera on a cable. */
const cameraPolicy = Config.all({
  /** The most bytes of one. Each is held in memory, and no RAW is so large. */
  largest: Settings.size("VITE_CAMERA_LARGEST", 512 * 1024 * 1024),
});

/** What the pages follow. It is read when the app is built. */
/** The program that connects the assistants of this computer. */
const companionPolicy = Config.all({
  /** Where it listens. The program has to be told the same. */
  port: Settings.size("VITE_COMPANION_PORT", Messages.CompanionPort),
  /** What a person runs to get and start it. */
  command: Config.String("VITE_COMPANION_COMMAND").pipe(
    Config.withDefault("nix run github:shikanime-studio/websites#companion"),
  ),
});

/** The list of versions. */
const versionsPolicy = Config.all({
  /** Changes under one, before someone wants the others too. */
  mostChanges: Settings.size("VITE_VERSION_CHANGES", 5),
});

/** The page with all modules. */
const modulesPolicy = Config.all({
  /** So many are drawn whole, where the browser's own search finds each. */
  whole: Settings.size("VITE_MODULES_WHOLE", 200),
});

/** What someone types about a photo. Files have room for a little text only. */
const detailsPolicy = Config.all({
  /** The most letters of a title, a name or a place. A link is longer. */
  line: Settings.size("VITE_DETAIL_LINE_MOST", 1000),
  /** The same for a description, and all keywords together. */
  text: Settings.size("VITE_DETAIL_TEXT_MOST", 5000),
  /** Lines of the field for a description. */
  lines: Settings.size("VITE_DETAIL_LINES", 4),
});

/** The map of where a photo was taken, and its search. */
const mapPolicy = Config.all({
  /** Close enough to tell one corner of a street from another. */
  closeZoom: Settings.size("VITE_CLOSE_ZOOM", 15),
  /** How long someone stops typing before their text is searched. */
  rest: Settings.span("VITE_PLACES_REST", "350 millis"),
  /** The fewest letters that are searched. The server takes no less than 3. */
  fewest: Settings.size("VITE_PLACES_FEWEST", 3),
});

export const pagePolicy = Config.all({
  details: detailsPolicy,
  map: mapPolicy,
  companion: companionPolicy,
  rest: restPolicy,
  round: roundPolicy,
  kept: keptPolicy,
  within: withinPolicy,
  edge: edgePolicy,
  effort: effortPolicy,
  record: recordPolicy,
  scenes: scenesPolicy,
  autocrop: autocropPolicy,
  bodyTone: bodyTonePolicy,
  fill: fillPolicy,
  ask: askPolicy,
  live: livePolicy,
  camera: cameraPolicy,
  pull: pullPolicy,
  versions: versionsPolicy,
  modules: modulesPolicy,
});
export type PagePolicy = Config.Success<typeof pagePolicy>;

/** The search of places by their name. */
export const placesPolicy = Config.all({
  /** How long the search of places has to answer. */
  patience: Settings.span("PLACES_PATIENCE", "5 seconds"),
  /** How many places are offered. */
  mostOffered: Settings.size("PLACES_MOST", 6),
  /** How long browsers keep an answer. */
  keptFor: Settings.span("PLACES_KEPT_FOR", "1 day"),
});

/** The projects that people share. */
export const sharingPolicy = Config.all({
  /** The most people in one project. */
  mostPeople: Settings.size("PROJECT_PEOPLE_MOST", 100),
  /** The most projects that someone is in. */
  mostProjects: Settings.size("PROJECTS_MOST", 500),
  /** The most invitations of one project that wait for an answer. */
  mostInvitations: Settings.size("INVITATIONS_MOST", 100),
  /** How long someone has to answer one. */
  invitedFor: Settings.span("INVITED_FOR", "14 days"),
});
export type SharingPolicy = Config.Success<typeof sharingPolicy>;

export const marketPolicy = Config.all({
  /** The most modules that one person shares. */
  mostShared: Settings.size("SHARED_MODULES_MOST", 50),
  /** How often one module can be sent. */
  mostVersions: Settings.size("MODULE_VERSIONS_MOST", 200),
  /** Bytes of pictures in them. The database is small and free. */
  mostPictureBytes: Settings.size("SHARED_PICTURES_MOST_BYTES", 10_000_000),
});
export type MarketPolicy = Config.Success<typeof marketPolicy>;

export const filesPolicy = Config.all({
  /** How long Boites has to open the files of a project. */
  filesWithin: Settings.span("PROJECT_FILES_WITHIN", "15 seconds"),
});
export type FilesPolicy = Config.Success<typeof filesPolicy>;

export const devicesPolicy = Config.all({
  /** As many devices as one person has open at once. */
  mostDevices: Settings.size("OPEN_DEVICES_MOST", 20),
});

export const modelsPolicy = Config.all({
  /** How long a browser keeps a model. It never changes under one id. */
  modelsFor: Settings.span("MODELS_KEPT_FOR", "365 days"),
});
