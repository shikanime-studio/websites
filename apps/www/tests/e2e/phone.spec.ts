import { test } from "@playwright/test";
import { phone, testOnPhones } from "@shikanime-studio/config/phone-page";
import { legalPages, legalPath } from "@shikanime-studio/design/legal";

test.use(phone());

testOnPhones(["/", ...legalPages.map((page) => legalPath(page, "en"))]);
