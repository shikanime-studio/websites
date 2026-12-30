import type { Subject, SubjectApp } from "./subjects";
import { Schema, Struct } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  readSubject,
  subjectApps,
  SubjectCardSchema,
  subjectText,
} from "./subjects";

const apps: SubjectApp[] = Struct.keys(subjectApps);
const key = fc
  .array(fc.stringMatching(/^[a-z0-9]{1,8}$/), { minLength: 1, maxLength: 8 })
  .map((parts) => parts.join("-"));
const subject: fc.Arbitrary<Subject> = fc.record({
  app: fc.constantFrom(...apps),
  key: fc.oneof(key, fc.uuid()),
});

describe("a subject in an address", () => {
  it("comes back as it was written", async () => {
    await fc.assert(
      fc.property(subject, (about) => {
        const text = subjectText(about);
        expect(readSubject(text)).toEqual(about);
        // Its address is as easy to read as the page of the thing.
        expect(encodeURIComponent(text)).toBe(text.replace(":", "%3A"));
      }),
    );
  });

  it("is nothing when it is anything else", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.anything(), fc.string()), (value) => {
        const about = readSubject(value);
        expect(about === null || subjectText(about) === value).toBe(true);
      }),
    );
    await fc.assert(
      fc.property(fc.stringMatching(/^[a-z]{1,8}$/), key, (app, name) => {
        fc.pre(!Object.hasOwn(subjectApps, app));
        expect(readSubject(`${app}:${name}`)).toBeNull();
      }),
    );
  });
});

describe("the card of a subject", () => {
  const isCard = Schema.is(SubjectCardSchema);
  const card = {
    kind: "Convention",
    title: "",
    path: "/",
    days: null,
    timezone: null,
    place: null,
    point: null,
    notes: [],
    facts: [],
    pictures: null,
  };

  it("only leads to a page of its own app", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.webPath(), fc.webUrl(), fc.string()),
        fc.constantFrom("", "/", "//", "/\\", "javascript:"),
        (end, start) => {
          const path = `${start}${end}`;
          if (!isCard({ ...card, path })) return;
          const site = "https://reiya.test";
          expect(new URL(path, site).origin).toBe(site);
        },
      ),
    );
    await fc.assert(
      fc.property(key, (name) => {
        expect(isCard({ ...card, path: `/events/${name}` })).toBe(true);
      }),
    );
  });

  it("only has pictures of the web, and days and zones that exist", async () => {
    await fc.assert(
      fc.property(fc.webUrl(), fc.string(), (address, text) => {
        const withPicture = (image: string) => ({
          ...card,
          pictures: { label: "", items: [{ title: "", image }] },
        });
        expect(isCard(withPicture(address))).toBe(true);
        expect(isCard(withPicture(`javascript:${text}`))).toBe(false);
        expect(isCard({ ...card, timezone: `Nowhere/${text}` })).toBe(false);
        expect(
          isCard({ ...card, days: { from: text, to: "2027-02-30" } }),
        ).toBe(false);
      }),
    );
  });
});
