import type { AnswersOf } from "@shikanime-studio/mcp/answers";
import type { SortieType } from "@shikanime-studio/sorties-sdk/contract";
import type { Context } from "effect";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Reactivity } from "effect/reactivity/Reactivity";
import {
  failedIn,
  readNow,
} from "@shikanime-studio/foundation/assistant/reading";
import { answering, cannot } from "@shikanime-studio/mcp/answers";
import { tools } from "@shikanime-studio/mcp/sorties";
import { subjectText } from "@shikanime-studio/sdk/subjects";
import { Clock, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { Client } from "../../rpc/client";
import { planAtom, sortieAtom, sortiesAtom } from "../atoms";
import { SITE } from "../config";
import { firstWindow } from "../planner/planner";
import { createShareToken } from "../sortie/sharing";

/** What Sorties answers an assistant, as the user who is signed in. */

type Needs = Context.Service.Identifier<typeof Client> | Reactivity;

const failed = failedIn(
  "Sorties",
  new Map([
    ["SortieNotFound", "There is no such sortie any more."],
    ["NotAllowed", "Only who runs a sortie can change it."],
    ["Unfit", "Sorties does not take this. Try something shorter."],
  ]),
);

const pageOf = (token: string) => `${SITE}/s/${token}`;

/** Without the addresses of guests, which nobody asked to pass on. */
const outlineOf = (sortie: SortieType) => ({
  id: sortie.id,
  title: sortie.title,
  kind: sortie.kind,
  status: sortie.status,
  starts: sortie.startsLocal,
  timezone: sortie.timezone,
  place: sortie.locationName,
  characters: sortie.characterNames,
  page: pageOf(sortie.shareToken),
});

const sortieOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  id: string,
) {
  const all = yield* readNow(registry, sortiesAtom).pipe(
    Effect.mapError(failed),
  );
  return (
    all.find((sortie) => sortie.id === id) ??
    (yield* cannot(`There is no sortie ${id}. Use an id from list_sorties.`))
  );
});

const placeNamed = (name: string) => ({
  locationName: name.trim(),
  locationAddress: name.trim(),
  // Where it is on the map is for the user to choose, on the page.
  locationLat: undefined,
  locationLng: undefined,
});

/** Goes up with each change that an assistant made. */
export const assistantChangesAtom = keepAlive(make(0));

/** Has every page read again what was changed. */
const touched = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { id, shareToken }: SortieType,
) {
  yield* invalidate([{ plan: [shareToken] }, { sortie: [id] }, "sorties"]);
  registry.update(assistantChangesAtom, (count) => count + 1);
});

export const answersFor = (
  registry: AtomRegistry,
): AnswersOf<typeof tools, Needs> => ({
  list_sorties: () =>
    readNow(registry, sortiesAtom).pipe(
      Effect.map((all) => ({ value: { sorties: all.map(outlineOf) } })),
      Effect.mapError(failed),
    ),

  get_sortie: Effect.fnUntraced(function* ({ sortie: id }) {
    const { shareToken } = yield* sortieOf(registry, id);
    const [detail, plan] = yield* Effect.all(
      [
        readNow(registry, sortieAtom(id)),
        readNow(registry, planAtom(shareToken)),
      ],
      { concurrency: "unbounded" },
    ).pipe(Effect.mapError(failed));
    return {
      value: {
        ...outlineOf(detail),
        about: detail.subjects.map(subjectText),
        notes: detail.description,
        isRunByUser: plan.viewer === "owner",
        characters: detail.characters.map(({ name, series }) => ({
          ...{ name, series },
        })),
        people: [
          ...detail.cast.map(({ name, role }) => ({ name, role })),
          ...detail.attendees.map((name) => ({ name })),
        ],
        lookingForDate: {
          firstDay: plan.windowStartsOn,
          days: plan.windowDays,
          minutes: plan.durationMinutes,
        },
      },
    };
  }),

  create_sortie: Effect.fnUntraced(function* (asked) {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const usual = firstWindow(timeZone, yield* Clock.currentTimeMillis);
    const client = yield* Client;
    const made = yield* client("createSortie", {
      shareToken: createShareToken(),
      kind: asked.kind ?? "outing",
      title: asked.title.trim(),
      description: asked.notes ?? "",
      ...placeNamed(asked.place ?? ""),
      timezone: timeZone,
      guests: [],
      window: {
        windowStartsOn: asked.firstDay ?? usual.windowStartsOn,
        windowDays: asked.days ?? usual.windowDays,
        durationMinutes: asked.minutes ?? usual.durationMinutes,
      },
    }).pipe(Effect.mapError(failed));
    yield* touched(registry, made);
    return { value: outlineOf(made) };
  }),

  set_notes: Effect.fnUntraced(function* ({ sortie: id, notes }) {
    const sortie = yield* sortieOf(registry, id);
    const client = yield* Client;
    yield* client("setNotes", { token: sortie.shareToken, notes }).pipe(
      Effect.mapError(failed),
    );
    yield* touched(registry, sortie);
    return { value: { sortie: id, notes } };
  }),

  set_place: Effect.fnUntraced(function* ({ sortie: id, place }) {
    const sortie = yield* sortieOf(registry, id);
    const client = yield* Client;
    yield* client("setPlace", {
      token: sortie.shareToken,
      ...placeNamed(place),
    }).pipe(Effect.mapError(failed));
    yield* touched(registry, sortie);
    return { value: { sortie: id, place } };
  }),

  set_days: Effect.fnUntraced(function* ({
    sortie: id,
    firstDay,
    days,
    minutes,
  }) {
    const sortie = yield* sortieOf(registry, id);
    const client = yield* Client;
    yield* client("setWindow", {
      token: sortie.shareToken,
      windowStartsOn: firstDay,
      windowDays: days,
      durationMinutes: minutes,
    }).pipe(Effect.mapError(failed));
    yield* touched(registry, sortie);
    return { value: { sortie: id, firstDay, days, minutes } };
  }),
});

export const answerAssistant = (registry: AtomRegistry) =>
  answering<typeof tools, Needs>("Sorties", tools, answersFor(registry));
