import type { SearchEntry } from "./search";
import { FullText, SearchText } from "@shikanime-studio/std";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { amountIn, search } from "./search";

const run = () => undefined;
const labelAt = String;
const sliders: readonly SearchEntry[] = [
  ["Light", "Exposure"],
  ["Light", "Contrast"],
  ["Mixer, Blue", "Saturation"],
  ["Mixer, Red", "Saturation"],
  ["Grain", "Grain size"],
].map(([detail = "", label = ""], index) => ({
  ...{ id: `${detail}.${label}`, label, detail, group: "Sliders", run },
  range: { min: -index - 1, max: index + 1, labelAt },
}));
const photos: readonly SearchEntry[] = ["_DSC0385.JPG", "beach 2.jpg"].map(
  (label) => ({ id: label, label, group: "Photos", isSearchedOnly: true, run }),
);
const entries = [...sliders, ...photos];
const slider = fc.constantFrom(...sliders);
const idsOf = (query: string) => search(query, entries).map(({ id }) => id);

describe("search", () => {
  it("finds each entry by its name, also half typed and in capitals", async () => {
    await fc.assert(
      fc.property(slider, fc.nat(), fc.boolean(), (entry, cut, isLoud) => {
        const words = `${entry.label} ${entry.detail}`.trim();
        expect(idsOf(isLoud ? words.toUpperCase() : words)).toContain(entry.id);
        const start = entry.label.slice(0, 1 + (cut % entry.label.length));
        const [first] = search(start, entries);
        expect(first!.label.toLowerCase()).toContain(
          start.trim().toLowerCase(),
        );
      }),
    );
  });

  it("keeps an amount within the slider", async () => {
    const amount = fc.double({ min: -1000, max: 1000, noNaN: true });
    await fc.assert(
      fc.property(slider, amount, (entry, typed) => {
        const query = `${entry.label} ${entry.detail} ${typed.toFixed(2)}`;
        const found = search(query, entries).find(({ id }) => id === entry.id)!;
        const { min, max } = entry.range!;
        expect(found.amount).toBeGreaterThanOrEqual(min);
        expect(found.amount).toBeLessThanOrEqual(max);
        const asked = Number(typed.toFixed(2)) + 0;
        if (asked >= min && asked <= max) expect(found.amount).toBe(asked);
      }),
    );
  });

  it("finds a name that ends in a number, and nothing for nonsense", () => {
    expect(idsOf("beach 2")).toContain("beach 2.jpg");
    expect(idsOf("0385")).toEqual(["_DSC0385.JPG"]);
    expect(idsOf("exposure banana")).toEqual([]);
  });

  it("offers what there are few of before anything is typed", () => {
    expect(idsOf(" ")).toEqual(sliders.map(({ id }) => id));
  });
});

describe("what takes any words", () => {
  it("comes last with them, and only once there are some", async () => {
    const anywhere: SearchEntry = {
      ...{ id: "anywhere", label: "", group: "Everywhere", run },
      taking: (label) => ({ label, run }),
    };
    await fc.assert(
      fc.property(fc.string(), (query) => {
        const found = search(query, [anywhere, ...entries]);
        const own = search(query, entries);
        const isTyped = SearchText.words(query).length > 0;
        expect(found.slice(0, own.length)).toEqual(own);
        expect(found.slice(own.length).map(({ label }) => label)).toEqual(
          isTyped ? [query.trim()] : [],
        );
      }),
    );
  });
});

describe("search, in other languages", () => {
  const named = (label: string): SearchEntry => ({
    ...{ id: label, label, group: "Sliders", run },
    range: { min: -5, max: 5, labelAt },
  });
  const words = [named("Température"), named("ノイズ軽減"), named("露光量")];
  const found = (query: string) =>
    search(query, words).map(({ id, amount }) => [id, amount]);

  it("does without accents, and finds the middle of a Japanese name", () => {
    expect(found("temp")).toEqual([["Température", undefined]]);
    expect(found("軽減")).toEqual([["ノイズ軽減", undefined]]);
  });

  it("reads a comma, and the wide digits of a Japanese keyboard", () => {
    expect(found("temperature 0,5")).toEqual([["Température", 0.5]]);
    expect(found("露光量\u3000\uFF10\uFF0E\uFF15")).toEqual([["露光量", 0.5]]);
  });
});

it("shows the best that it finds, and no more than it is asked for", async () => {
  await fc.assert(
    fc.property(slider, fc.nat(entries.length), ({ label }, most) => {
      const all = search(label, entries);
      expect(search(label, entries, { most })).toEqual(all.slice(0, most));
    }),
  );
});

describe("amountIn", () => {
  it("reads any number after a name", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -9999, max: 9999 }), (hundredths) => {
        const amount = hundredths / 100 + 0;
        expect(amountIn(`light exposure  ${amount} `)).toEqual({
          ...{ name: "light exposure", amount },
        });
      }),
    );
    expect(["exposure", "0.5", "exposure 0.5x"].map(amountIn)).toEqual([
      ...[null, null, null],
    ]);
    expect(amountIn("exposure +.5")?.amount).toBe(0.5);
  });
});

describe("search, in texts", () => {
  const word = fc.stringMatching(/^[a-z]{5,9}$/);
  const told = (label: string, text: string): SearchEntry => ({
    ...{ id: `${label}:${text}`, label, text: FullText.read(text) },
    ...{ group: "Guide", isSearchedOnly: true, run },
  });

  it("finds what an entry says, after all that is named so", async () => {
    await fc.assert(
      fc.property(word, fc.array(word, { maxLength: 30 }), (asked, others) => {
        const inText = told("42", [...others, asked].join(" "));
        const named = told(asked, "");
        const found = search(asked, [inText, named]);
        expect(found.map(({ id }) => id)).toEqual([named.id, inText.id]);
        const [first, second] = found;
        expect(first?.excerpt).toBeUndefined();
        expect(
          second?.excerpt?.some(
            ({ isFound, text }) => isFound && text === asked,
          ),
        ).toBe(true);
      }),
    );
  });

  it("looks for each word in the name and in the text", () => {
    const entry = told("Export", "Choose the quality of a picture.");
    expect(search("export quality", [entry])).toHaveLength(1);
    expect(search("export banana", [entry])).toEqual([]);
  });

  it("puts the text first that says most about it", () => {
    const aside = told("A", `Noise. ${"Something else. ".repeat(40)}`);
    const about = told("B", "Noise reduction takes noise out of a photo.");
    expect(search("noise", [aside, about]).map(({ label }) => label)).toEqual([
      ...["B", "A"],
    ]);
  });

  it("shows only so many of them", async () => {
    await fc.assert(
      fc.property(fc.nat(30), fc.nat(30), (count, mostInTexts) => {
        const all = Array.from({ length: count }, (_, index) =>
          told(String(index), "noise"),
        );
        expect(search("noise", all, { mostInTexts })).toHaveLength(
          Math.min(count, mostInTexts),
        );
      }),
    );
  });
});
