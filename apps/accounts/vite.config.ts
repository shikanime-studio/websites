import { studioApp } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [studioApp({ app: "accounts" })],
  // Accounts itself says which pages of other apps it answers.
  server: { cors: false },
});
