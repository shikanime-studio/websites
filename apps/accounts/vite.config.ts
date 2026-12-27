import { studioApp } from "@shikanime-studio/config/vite";
import { devtools } from "@tanstack/devtools-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [devtools(), studioApp("accounts")],
  // Accounts itself says which pages of other apps it answers.
  server: { cors: false },
});
