import { test } from "@playwright/test";
import { phone, testOnPhones } from "@shikanime-studio/config/phone-page";
import { sections } from "../../src/data/sections";
import { addressOf } from "../../src/lib/addresses";

test.use(phone());

testOnPhones(
  [
    ...sections.map(({ path }) => addressOf(path)),
    "/products/fade/architecture/",
  ],
  {
    // Their diagrams are drawn in the browser, and only then is it known how tall
    // one is.
    moving: [
      "/contributing/",
      "/infrastructure/",
      "/products/fade/architecture/",
    ],
  },
);
