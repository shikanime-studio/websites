import { test } from "@playwright/test";
import { phone, testOnPhones } from "@shikanime-studio/config/phone-page";

test.use(phone());

testOnPhones([
  "/",
  "/shikanime",
  "/william.phetsinorath",
  "/settings",
  "/guide",
  "/legal/privacy",
  "/whats-new",
]);
