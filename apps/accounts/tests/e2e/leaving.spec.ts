import { test } from "@playwright/test";
import { testLeavingMarkers } from "@shikanime-studio/config/leaving-markers";
import { leaveGoogleOut } from "../testings/without-google";

test.beforeEach(({ context }) => leaveGoogleOut(context));

testLeavingMarkers("/", "/login");
