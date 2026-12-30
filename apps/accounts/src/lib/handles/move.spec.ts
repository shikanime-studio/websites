import type { Page, Person } from "./move";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { moveOf } from "./move";

const ids = ["a", "b", "c", "d"] as const;
const handle = fc.constantFrom("mika", "ren", "yu", "zz");
const emailOf = (id: string) => `${id}@example.com`;

const people: fc.Arbitrary<Person[]> = fc
  .tuple(
    fc.subarray([...ids]),
    fc.shuffledSubarray(["mika", "ren"], { minLength: 0 }),
  )
  .map(([ids, names]) =>
    ids.map((id, at) => ({
      id,
      email: emailOf(id),
      username: names[at] ?? null,
    })),
  );
/** Each has a handle of its own in Sorties, and belongs to someone else. */
const pages: fc.Arbitrary<Page[]> = fc
  .tuple(
    fc.uniqueArray(handle),
    fc.shuffledSubarray([...ids], { minLength: ids.length }),
    fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }),
  )
  .map(([handles, ids, linked]) =>
    handles.map((handle, at) => ({
      handle,
      person: linked[at] ? ids[at]! : null,
      email: emailOf(ids[at]!).toUpperCase(),
    })),
  );

const after = (people: Person[], { given }: ReturnType<typeof moveOf>) =>
  people.map((person) => ({
    ...person,
    username:
      given.find(({ id }) => id === person.id)?.handle ?? person.username,
  }));

describe("moving the handles of Sorties", () => {
  it("changes no handle that is there, and gives each to one", async () => {
    await fc.assert(
      fc.property(pages, people, (pages, people) => {
        const move = moveOf(pages, people);
        const now = after(people, move);
        for (const [at, { username }] of people.entries()) {
          if (username) expect(now[at]!.username).toBe(username);
        }
        const names = now.flatMap(({ username }) => username ?? []);
        expect(new Set(names).size).toBe(names.length);
      }),
    );
  });

  it("gives each page's to its owner, or says why it did not", async () => {
    await fc.assert(
      fc.property(pages, people, (pages, people) => {
        const move = moveOf(pages, people);
        const now = after(people, move);
        for (const { handle, email } of pages) {
          const owner = now.find(
            (known) => known.email === email.toLowerCase(),
          );
          const isLeft = move.left.some((left) => left.handle === handle);
          expect(owner?.username === handle).toBe(!isLeft);
        }
      }),
    );
  });

  it("does nothing the second time", async () => {
    await fc.assert(
      fc.property(pages, people, (pages, people) => {
        const now = after(people, moveOf(pages, people));
        expect(moveOf(pages, now).given).toEqual([]);
      }),
    );
  });
});
