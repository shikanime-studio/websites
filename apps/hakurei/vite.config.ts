import { studioApp } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";
import { imagetools } from "vite-imagetools";

const typeface = /\.woff2?$/;

export default defineConfig({
  build: {
    // Of the hundreds of slices of its typefaces, a page needs a few. Small ones
    // would otherwise all be in the styles, which hold up the first paint.
    assetsInlineLimit: (file) => (typeface.test(file) ? false : undefined),
  },
  plugins: [imagetools(), studioApp({ app: "hakurei", pages: ["/"] })],
});
