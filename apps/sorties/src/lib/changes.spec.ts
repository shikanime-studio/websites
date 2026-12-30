import type {
  MyProfileType,
  PlanType,
  SortieType,
} from "@shikanime-studio/sorties-sdk/contract";
import type { ChangeType } from "./changes";
import type { SortieStatus } from "./sortie/sortie";
import { Status } from "@shikanime-studio/sorties-sdk/contract";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  Change,
  isAboutSortie,
  newSorties,
  planWith,
  profileWith,
  sortiesWith,
  statusWith,
} from "./changes";

/** Few of them, so that changes meet what they are about. */
const token = fc.constantFrom("a", "b");
const id = fc.constantFrom("1", "2");
const status = fc.constantFrom(...Status.literals);
const move = fc.record({
  _tag: fc.constantFrom("joinSharedSortie" as const, "leaveSortie" as const),
  token,
});
const window = fc.record({
  _tag: fc.constant("setWindow" as const),
  token,
  windowStartsOn: fc.constantFrom("2027-01-01", "2027-02-01"),
  windowDays: fc.integer({ min: 1, max: 14 }),
  durationMinutes: fc.integer({ min: 30, max: 900 }),
});
const statusChange = fc.record({
  _tag: fc.constant("changeSortieStatus" as const),
  id,
  status,
});
const saving = fc.record({
  _tag: fc.constant("saveMyProfile" as const),
  headline: fc.string(),
  bio: fc.string(),
  location: fc.string(),
  instagram: fc.string(),
  links: fc.array(fc.record({ label: fc.string(), url: fc.string() })),
  acceptRequests: fc.boolean(),
});
const creation = fc.record({
  _tag: fc.constant("createSortie" as const),
  shareToken: token,
  kind: fc.constantFrom("shoot" as const, "outing" as const),
  title: fc.string(),
  description: fc.string(),
  locationName: fc.string(),
  locationAddress: fc.string(),
  timezone: fc.string(),
  guests: fc.constant([]),
});
const changes: fc.Arbitrary<ChangeType[]> = fc.array(
  fc.oneof(move, window, statusChange, saving, creation),
);

const when = new Date(0);
const sortieOf = (key: string, at: SortieStatus): SortieType => ({
  id: key,
  kind: "shoot",
  title: "",
  description: "",
  status: at,
  ledBy: "p",
  requestedBy: "c",
  characterNames: "",
  startsLocal: null,
  timezone: "Europe/Paris",
  shareToken: key === "1" ? "a" : "b",
  windowStartsOn: null,
  durationMinutes: 60,
  guests: [],
  locationName: "",
  locationAddress: "",
  locationLat: null,
  locationLng: null,
  convention: null,
  deliveryReadyAt: null,
  createdAt: when,
  updatedAt: when,
});

interface World {
  readonly sorties: readonly SortieType[];
  readonly plans: Readonly<Record<"a" | "b", PlanType>>;
  readonly profile: MyProfileType;
}
const plan: fc.Arbitrary<PlanType> = fc.record({
  viewer: fc.constantFrom("visitor", "member", "owner"),
  windowStartsOn: fc.constantFrom(null, "2026-12-01"),
  windowDays: fc.integer({ min: 1, max: 14 }),
  durationMinutes: fc.integer({ min: 30, max: 900 }),
  timezone: fc.constant("Europe/Paris"),
  startsLocal: fc.constant(null),
  canWriteEvent: fc.boolean(),
  googleEventUrl: fc.constant(null),
  people: fc.constant([]),
  guests: fc.constant([]),
});
const world: fc.Arbitrary<World> = fc.record({
  sorties: fc
    .tuple(status, status)
    .map(([one, other]) => [sortieOf("1", one), sortieOf("2", other)]),
  plans: fc.record({ a: plan, b: plan }),
  profile: saving.map(({ _tag, ...fields }) => ({
    ...fields,
    handle: null,
    name: "P",
  })),
});

/** What the server makes of one change. */
function take(before: World, change: ChangeType): World {
  const planned = (of: string, patch: (old: PlanType) => PlanType): World => ({
    ...before,
    plans: {
      a: of === "a" ? patch(before.plans.a) : before.plans.a,
      b: of === "b" ? patch(before.plans.b) : before.plans.b,
    },
  });
  switch (change._tag) {
    case "createSortie":
      return before;
    case "changeSortieStatus":
      return {
        ...before,
        sorties: before.sorties.map((sortie) =>
          sortie.id === change.id
            ? { ...sortie, status: change.status }
            : sortie,
        ),
      };
    case "setWindow":
      return planned(change.token, (old) => ({
        ...old,
        windowStartsOn: change.windowStartsOn,
        windowDays: change.windowDays,
        durationMinutes: change.durationMinutes,
      }));
    case "joinSharedSortie":
    case "leaveSortie": {
      const viewer =
        change._tag === "leaveSortie"
          ? ("visitor" as const)
          : ("member" as const);
      return planned(change.token, (old) =>
        old.viewer === "owner" ? old : { ...old, viewer },
      );
    }
    case "saveMyProfile": {
      const { _tag, ...fields } = change;
      return { ...before, profile: { ...before.profile, ...fields } };
    }
  }
}

/** What the pages show of what was read, while `waiting` is not answered. */
const shown = (read: World, waiting: ChangeType[]): World => ({
  sorties: read.sorties.map((sortie) => ({
    ...sortie,
    status: statusWith(sortie, waiting),
  })),
  plans: {
    a: planWith("a", read.plans.a, waiting),
    b: planWith("b", read.plans.b, waiting),
  },
  profile: profileWith(read.profile, waiting),
});

describe("a page with changes that wait", () => {
  it("shows what the server will have, however many it has already", async () => {
    await fc.assert(
      fc.asyncProperty(world, changes, fc.nat(), async (start, made, cut) => {
        // It took some of them, and the answers got lost.
        const taken = made.slice(0, cut % (made.length + 1));
        const read = taken.reduce(take, start);
        expect(shown(read, made)).toEqual(made.reduce(take, start));
      }),
    );
  });

  it("leaves out the sorties they left", async () => {
    await fc.assert(
      fc.asyncProperty(world, changes, async ({ sorties }, made) => {
        const listed = sortiesWith(sorties, made).map((one) => one.shareToken);
        for (const { shareToken } of sorties) {
          const moves = made.filter(
            (change) =>
              (change._tag === "joinSharedSortie" ||
                change._tag === "leaveSortie") &&
              change.token === shareToken,
          );
          const hasLeft = moves.at(-1)?._tag === "leaveSortie";
          expect(listed.includes(shareToken)).toBe(!hasLeft);
        }
      }),
    );
  });

  it("has every sortie that was made here, the last one first", async () => {
    await fc.assert(
      fc.asyncProperty(changes, async (made) => {
        expect(newSorties(made).reverse()).toEqual(
          made.filter((change) => change._tag === "createSortie"),
        );
      }),
    );
  });
});

describe("a change", () => {
  it("is the same after it was kept on the device", async () => {
    const codec = Schema.toCodecJson(Change);
    await fc.assert(
      fc.asyncProperty(changes, async (made) => {
        for (const change of made) {
          const text = JSON.stringify(Schema.encodeSync(codec)(change));
          expect(Schema.decodeUnknownSync(codec)(JSON.parse(text))).toEqual(
            change,
          );
        }
      }),
    );
  });

  it("is still read when it waits since ids were numbers", async () => {
    await fc.assert(
      fc.property(fc.nat(), status, (id, status) => {
        const kept = { _tag: "changeSortieStatus", id, status };
        expect(
          Schema.decodeUnknownSync(Schema.toCodecJson(Change))(kept),
        ).toEqual({ ...kept, id: String(id) });
      }),
    );
  });
});

describe("what waits next to a sortie", () => {
  it("is what changes its status, its days, or who is in it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(move, window, statusChange, saving, creation),
        id,
        token,
        async (change, id, shareToken) => {
          const names = [
            { id, token: shareToken },
            { id, token: "" },
            { id: "", token: shareToken },
          ];
          const [both, byId, byToken] = names.map((name) =>
            isAboutSortie(change, { id: name.id, shareToken: name.token }),
          );
          // One of the two names is enough, and nothing else counts.
          expect(both).toBe(byId === true || byToken === true);
          expect(byId).toBe(
            change._tag === "changeSortieStatus" && change.id === id,
          );
          expect(isAboutSortie(change, { id: "", shareToken: "" })).toBe(false);
          if (change._tag === "leaveSortie" || change._tag === "setWindow")
            expect(byToken).toBe(change.token === shareToken);
        },
      ),
    );
  });
});
