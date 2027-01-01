import { Duration, Effect, Layer, Option, Stream } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { pages } from "./source";
import { wikidata } from "./wikidata";

/** Small, so that a few things already fill pages. */
const pageSize = 20;
const source = wikidata({ pageSize, patience: Duration.seconds(55) });

const ENTITY = "http://www.wikidata.org/entity/";

/** Something as Wikidata has it. */
const thing = fc.record({
  item: fc.integer({ min: 1, max: 1e6 }).map((id) => `Q${String(id)}`),
  kind: fc.constantFrom("Series", "Character"),
  // Few moments, so that many things changed in the same one.
  changed: fc
    .integer({ min: 0, max: 40 })
    .map((s) => new Date(s * 1000).toISOString().replace(".000", "")),
  english: fc.option(fc.string()),
  japanese: fc.option(fc.string()),
  articles: fc.nat(300),
  works: fc.array(
    fc.integer({ min: 1, max: 99 }).map((id) => `Q${String(id)}`),
  ),
});
type Thing = typeof thing extends fc.Arbitrary<infer T> ? T : never;

const cell = (value: string | null) => (value === null ? {} : { value });
const present = (row: Record<string, object>) =>
  Object.fromEntries(
    Object.entries(row).filter(([, value]) => "value" in value),
  );

/** Answers the two questions that the source asks, over these things. */
function answer(things: readonly Thing[], query: string) {
  if (query.includes("schema:dateModified")) {
    const kind = query.includes("wd:Q80447738") ? "Character" : "Series";
    const after = /\?at > "([^"]+)"[^>]+> "([^"]+)"/.exec(query);
    const [, moment = "", item = ""] = after ?? [];
    return things
      .filter((one) => one.kind === kind)
      .map((one) => ({ ...one, entity: ENTITY + one.item }))
      .filter(
        (one) =>
          one.changed > moment || (one.changed === moment && one.entity > item),
      )
      .sort((a, b) =>
        `${a.changed} ${a.entity}` < `${b.changed} ${b.entity}` ? -1 : 1,
      )
      .slice(0, pageSize)
      .map(({ entity, changed }) => ({
        item: cell(entity),
        changed: cell(changed),
      }));
  }
  const asked = new Set(query.match(/(?<=wd:)Q\d+/g));
  return things
    .filter(({ item }) => asked.has(item))
    .map((one) =>
      present({
        item: cell(ENTITY + one.item),
        articles: cell(String(one.articles)),
        english: cell(one.english),
        japanese: cell(one.japanese),
        works: cell(one.works.map((work) => ENTITY + work).join(" ")),
      }),
    );
}

const answering = (respond: (query: string) => Response) =>
  Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.sync(() => {
        const { body } = request;
        const query =
          body._tag === "Uint8Array"
            ? new URLSearchParams(new TextDecoder().decode(body.body))
            : new URLSearchParams();
        return HttpClientResponse.fromWeb(
          request,
          respond(query.get("query") ?? ""),
        );
      }),
    ),
  );

const over = (things: readonly Thing[]) =>
  answering((query) =>
    Response.json({ results: { bindings: answer(things, query) } }),
  );

const readAll = (things: readonly Thing[], since: Option.Option<string>) =>
  Effect.runPromise(
    pages(source, since).pipe(Stream.runCollect, Effect.provide(over(things))),
  );

const nameOf = ({ english, japanese }: Thing) =>
  [english, japanese].map((name) => name?.trim() ?? "").find(Boolean) ?? "";
const some = (minLength: number, maxLength: number) =>
  fc.uniqueArray(thing, {
    minLength,
    maxLength,
    size: "max",
    selector: ({ item }) => item,
  });

it("finds everything that has a name once", async () => {
  await fc.assert(
    fc.asyncProperty(some(0, 2.5 * pageSize), async (things) => {
      const found = (await readAll(things, Option.none())).flatMap(
        (page) => page.found,
      );
      const named = things.filter((one) => nameOf(one) !== "");
      expect(found.map((one) => one.externalId).sort()).toEqual(
        named.map(({ item }) => item).sort(),
      );
      const byItem = new Map(things.map((one) => [one.item, one]));
      for (const one of found) {
        const said = byItem.get(one.externalId);
        expect(one.name).toBe(said && nameOf(said));
        expect(one.articleCount).toBe(said?.articles);
        if (one._tag === "Character") {
          expect(one.series).toEqual([...(said?.works ?? [])].sort());
        }
      }
    }),
    { numRuns: 15 },
  );
});

it("brings each kind in turn, however many there are of the other", async () => {
  await fc.assert(
    fc.asyncProperty(some(0, 5 * pageSize), async (things) => {
      const found = (await readAll(things, Option.none())).map((page) =>
        page.found.map((one) => one._tag),
      );
      const left = things.filter((one) => nameOf(one) !== "");
      for (const at of found.keys()) {
        // Two pages one after the other have some of all that is left.
        const here = found.slice(at, at + 2).flat();
        const rest = found.slice(at).flat();
        expect(new Set(here)).toEqual(new Set(rest));
      }
      expect(found.flat()).toHaveLength(left.length);
    }),
    { numRuns: 15 },
  );
});

it("reads only what changed since, wherever it stopped", async () => {
  await fc.assert(
    fc.asyncProperty(
      some(1, 2 * pageSize),
      fc.uniqueArray(fc.nat(), { maxLength: 5 }),
      async (things, picked) => {
        const cursor = (await readAll(things, Option.none())).at(-1)?.cursor;
        const changed = new Set(picked.map((at) => at % things.length));
        const later = things.map((one, at) =>
          changed.has(at) ? { ...one, changed: "2027-01-01T00:00:00Z" } : one,
        );
        const found = (
          await readAll(later, Option.fromUndefinedOr(cursor))
        ).flatMap((page) => page.found);
        expect(found.map((one) => one.externalId).sort()).toEqual(
          later
            .filter((one, at) => changed.has(at) && nameOf(one) !== "")
            .map(({ item }) => item)
            .sort(),
        );
      },
    ),
    { numRuns: 15 },
  );
});

it("fails when Wikidata is away or says something else", async () => {
  const response = fc.oneof(
    fc.constantFrom(400, 429, 500, 503).map((status) => ({ status, body: "" })),
    fc.json().map((body) => ({ status: 200, body })),
    fc.string().map((body) => ({ status: 200, body })),
  );
  await fc.assert(
    fc.asyncProperty(response, async ({ status, body }) => {
      const failure = await Effect.runPromise(
        source
          .read(Option.none())
          .pipe(
            Effect.provide(answering(() => new Response(body, { status }))),
            Effect.flip,
          ),
      );
      expect(failure._tag).toBe("SourceFailed");
    }),
  );
});

it("starts over from a cursor that it can't read", async () => {
  await fc.assert(
    fc.asyncProperty(some(0, 5), fc.string(), async (things, cursor) => {
      expect(await readAll(things, Option.some(cursor))).toEqual(
        await readAll(things, Option.none()),
      );
    }),
    { numRuns: 20 },
  );
});
