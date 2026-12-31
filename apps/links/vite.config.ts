import { studioApp } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";
import { handles, pageOf } from "./src/lib/profiles";

export default defineConfig({
  plugins: [studioApp({ app: "links", pages: handles.map(pageOf) })],
});
