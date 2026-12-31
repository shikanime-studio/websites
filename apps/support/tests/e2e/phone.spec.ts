import { test } from "@playwright/test";
import { phone, testOnPhones } from "@shikanime-studio/config/phone-page";

test.use(phone());

testOnPhones([
  "/",
  "/inbox",
  "/tickets/any",
  "/settings",
  "/guide",
  "/legal/privacy",
  "/whats-new",
]);
