import { describe, expect, it } from "vitest";
import { CATALOGS } from "./messages";

type Catalog = Record<string, { defaultMessage: string }>;
const english: Catalog = CATALOGS.en;
const blanks = (text = "") => Array.from(text.matchAll(/\{(\w+)\}/g), ([, name]) => name).sort();

describe.each(Object.entries(CATALOGS))("the messages in %s", (_, messages) => {
  const catalog: Catalog = messages;

  it("say all that the English ones say, and nothing else", () => {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(english).sort());
  });

  it.each(Object.entries(catalog))(
    "%s has words, with the same blanks to fill in",
    (key, { defaultMessage }) => {
      expect(defaultMessage.trim()).not.toBe("");
      expect(blanks(defaultMessage)).toEqual(
        blanks(english[key]?.defaultMessage),
      );
    },
  );
});
