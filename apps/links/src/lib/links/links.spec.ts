// @vitest-environment node
import type { Invitation } from "@shikanime-studio/sorties-sdk/invitation";
import { Duration, Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { linkOf, linksWith, SortiesSite } from "../../testings/around";
import { addLink, changeLink, listLinks, moveLink, removeLink } from "./links";

const sortieKnownFor = Duration.minutes(5);
const at = (minutes: number) => new Date(minutes * 60_000);
const doing = (minutes = 0, mostLinks = 50) => ({
  ...{ now: at(minutes), site: SortiesSite, mostLinks, sortieKnownFor },
});
const siteOf = (name: number) => `https://site-${name}.example/`;

const step = fc.oneof(
  fc.record({ do: fc.constant("add" as const), site: fc.nat({ max: 6 }) }),
  fc.record({
    do: fc.constantFrom("up" as const, "down" as const, "remove" as const),
    which: fc.nat({ max: 6 }),
  }),
);
type Step = typeof step extends fc.Arbitrary<infer T> ? T : never;

/** What the list should be after a step, without a database. */
function after(list: readonly string[], next: Step, most: number): string[] {
  if (next.do === "add") {
    const url = siteOf(next.site);
    return list.includes(url) || list.length >= most
      ? [...list]
      : [...list, url];
  }
  const { which } = next;
  const url = list[which];
  if (url === undefined) return [...list];
  const others = list.filter((each) => each !== url);
  if (next.do === "remove") return others;
  const to = Math.max(0, which + (next.do === "up" ? -1 : 1));
  return [...others.slice(0, to), url, ...others.slice(to)];
}

/** The step on Ann's page, which may be refused. */
const tried = (next: Step, id: string, most: number) => {
  if (next.do === "add") {
    const written = { url: siteOf(next.site), name: "" };
    return Effect.ignore(addLink("ann", written, doing(0, most)));
  }
  return next.do === "remove"
    ? Effect.ignore(removeLink("ann", id))
    : Effect.ignore(moveLink("ann", { id, way: next.do }));
};

it("keeps the order that someone gives, and touches nobody else's", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(step, { maxLength: 15 }),
      fc.integer({ min: 1, max: 5 }),
      async (steps, most) => {
        const { run } = await linksWith(["ann", "ben"]);
        const read = (who: string) => run(listLinks(who, doing()));
        await run(addLink("ben", { url: siteOf(0), name: "" }, doing()));
        let expected: string[] = [];
        for (const next of steps) {
          const links = await read("ann");
          const id = links[next.do === "add" ? 0 : next.which]?.id ?? "none";
          await run(tried(next, id, most));
          expected = after(expected, next, most);
          expect((await read("ann")).map(({ url }) => url)).toEqual(expected);
        }
        const [other] = await read("ben");
        const theirs = other?.id ?? "";
        const refused = await run(
          Effect.all([
            Effect.flip(removeLink("ann", theirs)),
            Effect.flip(moveLink("ann", { id: theirs, way: "up" })),
            Effect.flip(
              changeLink(
                "ann",
                { id: theirs, url: siteOf(9), name: "" },
                doing(),
              ),
            ),
          ]),
        );
        expect(refused.map(({ _tag }) => _tag)).toEqual(
          refused.map(() => "NoLink"),
        );
        expect(await read("ben")).toEqual([other]);
      },
    ),
    { numRuns: 25 },
  );
});

describe("the link of a sortie", () => {
  const token = "0123456789abcdef01234567";
  const sortie = (more: Partial<Invitation> = {}): Invitation => ({
    ...{ token, title: "Picnic", startsLocal: "2027-06-05" },
    ...{ timezone: "Europe/Paris", overAt: at(1000).getTime(), ...more },
  });

  it("takes its name and its date from Sorties, and follows them", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        fc.integer({ min: 0, max: 20 }),
        async (before, later, minutes) => {
          const around = { handles: {}, sorties: [sortie({ title: before })] };
          const { run } = await linksWith(["ann"], around);
          await run(
            addLink("ann", { url: linkOf(token), name: "mine" }, doing()),
          );
          around.sorties = [
            sortie({ title: later, startsLocal: "2027-07-08T10:30" }),
          ];
          const [shown] = await run(listLinks("ann", doing(minutes)));
          const isAsked = minutes >= Duration.toMinutes(sortieKnownFor);
          expect(shown).toMatchObject({
            name: isAsked ? later : before,
            sortie: {
              startsLocal: isAsked ? "2027-07-08T10:30" : "2027-06-05",
              state: "coming",
            },
          });
        },
      ),
      { numRuns: 25 },
    );
  });

  it("stays as it was while Sorties is away, and is over on its day", async () => {
    const around: Parameters<typeof linksWith>[1] = {
      handles: {},
      sorties: [sortie()],
    };
    const { run } = await linksWith(["ann"], around);
    await run(addLink("ann", { url: linkOf(token), name: "" }, doing()));
    around.sorties = null;
    for (const [minutes, state] of [
      [999, "coming"],
      [1000, "over"],
    ] as const) {
      expect(await run(listLinks("ann", doing(minutes)))).toMatchObject([
        { name: "Picnic", sortie: { state } },
      ]);
    }
  });

  it("is refused when it opens nothing, or nobody can say", async () => {
    const around: Parameters<typeof linksWith>[1] = {
      handles: {},
      sorties: [],
    };
    const { run } = await linksWith(["ann"], around);
    const refusal = () =>
      run(
        Effect.flip(addLink("ann", { url: linkOf(token), name: "" }, doing())),
      );
    expect(await refusal()).toMatchObject({ _tag: "NoSortie" });
    around.sorties = null;
    expect(await refusal()).toMatchObject({ _tag: "SortiesAway" });
    expect(await run(listLinks("ann", doing()))).toEqual([]);
  });

  it("can become any other link", async () => {
    const { run } = await linksWith(["ann"], {
      handles: {},
      sorties: [sortie()],
    });
    await run(addLink("ann", { url: linkOf(token), name: "" }, doing()));
    const [{ id } = { id: "" }] = await run(listLinks("ann", doing()));
    await run(changeLink("ann", { id, url: siteOf(1), name: "Mine" }, doing()));
    expect(await run(listLinks("ann", doing()))).toEqual([
      { id, name: "Mine", url: siteOf(1), sortie: null },
    ]);
  });
});
