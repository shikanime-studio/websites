import { test } from "@playwright/test";
import { testSharedSettings } from "@shikanime-studio/config/settings-page";
import { leaveGoogleOut } from "./without-google";

test.beforeEach(({ context }) => leaveGoogleOut(context));

testSharedSettings("/login");
