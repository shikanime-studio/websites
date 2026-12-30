import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": /account/,
  "/login": "Welcome back",
  "/guide/get-started": "Get started with Shikanime Studio",
  "/legal/privacy": "Privacy",
  "/whats-new": "What's new",
});
saysWhenOffline();
