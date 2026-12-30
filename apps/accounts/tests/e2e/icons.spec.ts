import { test } from "@playwright/test";
import { testIconTooltips } from "@shikanime-studio/config/icon-tooltips";
import { leaveGoogleOut } from "./without-google";

test.beforeEach(({ context }) => leaveGoogleOut(context));

testIconTooltips("/login");
