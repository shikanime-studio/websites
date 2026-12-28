import { faultsOfSchema } from "@shikanime-studio/config/tables";
import { expect, it } from "vitest";
import * as schema from "./schema";

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual([]);
});
