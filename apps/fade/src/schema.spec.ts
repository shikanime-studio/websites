// @vitest-environment node
import {
  faultsOfMigrations,
  migrated,
} from "@shikanime-studio/config/migrations";
import { faultsOfSchema } from "@shikanime-studio/config/tables";
import { expect, it } from "vitest";
import * as schema from "./schema";

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual([]);
});

it("has the tables that the migrations make", () => {
  expect(faultsOfMigrations(schema, migrated())).toEqual([]);
});
