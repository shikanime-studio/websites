import { test } from "@playwright/test";
import { phone, testOnPhones } from "@shikanime-studio/config/phone-page";
import { sections } from "../../src/data/sections";
import { addressOf, libraryId } from "../../src/lib/addresses";

test.use(phone());

testOnPhones([
  ...sections.map(({ path }) => addressOf(path)),
  "/products/fade/architecture/",
  // Its tables are made from the code.
  addressOf(libraryId("markdown")),
]);
