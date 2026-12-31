import { expect, it } from "vitest";
import { missingTexts } from "./legal-texts";

it("has every legal page in every language", () => {
  expect(missingTexts).toEqual([]);
});
