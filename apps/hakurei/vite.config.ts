import { sizedPictures } from "@shikanime-studio/config/sized-pictures";
import { studioApp } from "@shikanime-studio/config/vite";
import { defineConfig } from "vite";

const typeface = /\.woff2?$/;

export default defineConfig({
  build: {
    // Of the hundreds of slices of its typefaces, a page needs a few. Small ones
    // would otherwise all be in the styles, which hold up the first paint.
    assetsInlineLimit: (file) => (typeface.test(file) ? false : undefined),
  },
  plugins: [sizedPictures(), studioApp({ app: "hakurei", pages: ["/"] })],
});
