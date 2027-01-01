import { MaxRecipients } from "@shikanime-studio/transfert-sdk/recipients";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Recipients from "./recipients";

const word = fc.stringMatching(/^[a-z][a-z0-9]{0,8}$/);
const handle = fc.stringMatching(/^[a-z0-9-]{2,48}$/);
const address = fc.oneof(
  fc.tuple(word, word).map(([name, host]) => `${name}@${host}.com`),
  handle.map((one) => `@${one}`),
);
const noAddress = word.map((one) => `${one}@`);
const gap = fc.constantFrom(" ", ", ", ",", ";", "\n");

/** Someone who types each, and adds it. */
const adding = (all: readonly string[]) =>
  all.reduce(
    (recipients, one) => Recipients.add(Recipients.type(recipients, one)),
    Recipients.noRecipients,
  );

describe("who gets a link", () => {
  it("is the same for who adds each and who pastes a list, each once", async () => {
    await fc.assert(
      fc.property(fc.array(address, { maxLength: 30 }), gap, (all, between) => {
        const one = adding(all);
        const pasted = Recipients.type(
          Recipients.noRecipients,
          all.map((each) => `${each}${between}`).join(""),
        );
        expect(one).toEqual({ added: [...new Set(all)], typing: "" });
        expect(pasted).toEqual(one);
        expect(Recipients.areWrong(one)).toBe(
          new Set(all).size > MaxRecipients,
        );
      }),
    );
  });

  it("counts the last one without adding it", async () => {
    await fc.assert(
      fc.property(fc.array(address, { maxLength: 9 }), address, (all, last) => {
        const typing = Recipients.type(adding(all), last);
        expect(Recipients.everyoneIn(typing)).toEqual(
          Recipients.everyoneIn(Recipients.add(typing)),
        );
        expect(Recipients.everyoneIn(typing)).toContain(last);
      }),
    );
  });

  it("keeps what is no address in the field, and names it", async () => {
    await fc.assert(
      fc.property(
        fc.array(address, { maxLength: 9 }),
        noAddress,
        (all, wrong) => {
          const tried = Recipients.add(Recipients.type(adding(all), wrong));
          expect(tried.typing).toBe(wrong);
          expect(Recipients.wrongIn(tried)).toBe(wrong);
          expect(Recipients.areWrong(tried)).toBe(true);
          expect(Recipients.everyoneIn(tried)).toEqual([...new Set(all)]);
        },
      ),
    );
  });

  it("takes a handle without its @, but not before it is added", async () => {
    await fc.assert(
      fc.property(fc.array(address, { maxLength: 9 }), handle, (all, one) => {
        // As the keyboard of a phone writes it.
        const typing = Recipients.type(adding(all), `${one} `);
        expect(typing.added).toEqual([...new Set(all)]);
        expect(Recipients.add(typing)).toEqual({
          added: [...new Set([...all, `@${one}`])],
          typing: "",
        });
      }),
    );
  });

  it("leaves out who is taken off, and nobody else", async () => {
    const some = fc.uniqueArray(address, { minLength: 1, maxLength: 9 });
    await fc.assert(
      fc.property(some, fc.nat(), (all, at) => {
        const added = adding(all);
        const gone = added.added[at % all.length]!;
        expect(Recipients.remove(added, gone).added).toEqual(
          all.filter((one) => one !== gone),
        );
      }),
    );
  });
});
