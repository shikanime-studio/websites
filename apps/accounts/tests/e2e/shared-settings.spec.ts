import { test } from "@playwright/test";
import { testSharedSettings } from "@shikanime-studio/config/settings-page";
import { leaveGoogleOut } from "../testings/without-google";

test.beforeEach(({ context }) => leaveGoogleOut(context));

testSharedSettings("/login");
