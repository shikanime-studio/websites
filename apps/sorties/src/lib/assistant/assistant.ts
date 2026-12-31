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
import { planAtom, sortiesAtom } from "../atoms";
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
  status: sortie.status,
  starts: sortie.startsLocal,
  timezone: sortie.timezone,
  place: sortie.locationName,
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
  { shareToken }: SortieType,
) {
  yield* invalidate([{ plan: [shareToken] }, "sorties"]);
  registry.update(assistantChangesAtom, (count) => count + 1);
});

type Answers = AnswersOf<typeof tools, Needs>;

const readingAnswers = (
  registry: AtomRegistry,
): Pick<Answers, "get_sortie" | "list_sorties"> => ({
  list_sorties: () =>
    readNow(registry, sortiesAtom).pipe(
      Effect.map((all) => ({ value: { sorties: all.map(outlineOf) } })),
      Effect.mapError(failed),
    ),

  get_sortie: Effect.fnUntraced(function* ({ sortie: id }) {
    const sortie = yield* sortieOf(registry, id);
    const token = sortie.shareToken;
    const client = yield* Client;
    const [shared, plan] = yield* Effect.all(
      [
        client("getSharedSortie", { token }),
        readNow(registry, planAtom(token)),
      ],
      { concurrency: "unbounded" },
    ).pipe(Effect.mapError(failed));
    return {
      value: {
        ...outlineOf(sortie),
        about: shared?.subjects.map(subjectText) ?? [],
        notes: sortie.description,
        isRunByUser: plan.viewer === "owner",
        people: plan.people.map(({ name }) => ({ name })),
        lookingForDate: {
          firstDay: plan.windowStartsOn,
          days: plan.windowDays,
          minutes: plan.durationMinutes,
        },
      },
    };
  }),
});

const creatingAnswers = (
  registry: AtomRegistry,
): Pick<Answers, "create_sortie"> => ({
  create_sortie: Effect.fnUntraced(function* (asked) {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const usual = firstWindow(timeZone, yield* Clock.currentTimeMillis);
    const client = yield* Client;
    const made = yield* client("createSortie", {
      shareToken: createShareToken(),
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
});

const changingAnswers = (
  registry: AtomRegistry,
): Pick<Answers, "set_days" | "set_notes" | "set_place"> => {
  /** Has one of the user's sorties changed by its token. */
  const changing = Effect.fnUntraced(function* <
    A,
    E extends { readonly _tag: string },
    R,
  >(id: string, change: (token: string) => Effect.Effect<A, E, R>) {
    const sortie = yield* sortieOf(registry, id);
    yield* change(sortie.shareToken).pipe(Effect.mapError(failed));
    yield* touched(registry, sortie);
  });
  return {
    set_notes: Effect.fnUntraced(function* ({ sortie, notes }) {
      const client = yield* Client;
      yield* changing(sortie, (token) => client("setNotes", { token, notes }));
      return { value: { sortie, notes } };
    }),
    set_place: Effect.fnUntraced(function* ({ sortie, place }) {
      const client = yield* Client;
      yield* changing(sortie, (token) =>
        client("setPlace", { token, ...placeNamed(place) }),
      );
      return { value: { sortie, place } };
    }),
    set_days: Effect.fnUntraced(function* ({
      sortie,
      firstDay,
      days,
      minutes,
    }) {
      const client = yield* Client;
      yield* changing(sortie, (token) =>
        client("setWindow", {
          token,
          windowStartsOn: firstDay,
          windowDays: days,
          durationMinutes: minutes,
        }),
      );
      return { value: { sortie, firstDay, days, minutes } };
    }),
  };
};

export const answersFor = (registry: AtomRegistry): Answers => ({
  ...readingAnswers(registry),
  ...creatingAnswers(registry),
  ...changingAnswers(registry),
});

export const answerAssistant = (registry: AtomRegistry) =>
  answering<typeof tools, Needs>("Sorties", tools, answersFor(registry));
