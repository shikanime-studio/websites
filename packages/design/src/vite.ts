import stylex from "@stylexjs/unplugin";
import { Features } from "lightningcss";

/**
 * Where the studio's own StyleX rules go: last, so that an `xstyle` has the
 * final word. `styles.css` orders the layers the same way.
 */
export const productLayers = {
  before: [
    "reset",
    "theme",
    "base",
    "astryx-base",
    "astryx-theme",
    "components",
    "utilities",
  ],
  prefix: "product",
};

/**
 * Compiles `stylex.create()` the same way in every app.
 *
 * Goes before `react()` in `vite.config.ts`, and in `vitest.config.ts` when a
 * test renders a component with an `xstyle`.
 */
export function studioStylex() {
  return stylex.vite({
    useCSSLayers: productLayers,
    // The theme's colours are light-dark() pairs, and lowering them here would
    // lose the page's color-scheme.
    lightningcssOptions: { exclude: Features.LightDark },
  });
}
