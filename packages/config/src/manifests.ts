import { Schema } from "effect";

const Icon = Schema.Struct({
  src: Schema.String,
  sizes: Schema.String,
  type: Schema.Literal("image/png"),
  purpose: Schema.optional(Schema.Literal("maskable")),
});

/** What a browser needs to put an app on the home screen, in `site.webmanifest`. */
export const WebManifest = Schema.Struct({
  name: Schema.NonEmptyString,
  short_name: Schema.NonEmptyString.check(Schema.isMaxLength(12)),
  description: Schema.NonEmptyString,
  id: Schema.Literal("/"),
  start_url: Schema.String.check(Schema.isPattern(/^\//)),
  scope: Schema.Literal("/"),
  display: Schema.Literal("standalone"),
  background_color: Schema.String.check(Schema.isPattern(/^#[0-9a-f]{6}$/)),
  theme_color: Schema.String.check(Schema.isPattern(/^#[0-9a-f]{6}$/)),
  icons: Schema.Array(Icon),
});

/** One of each, and no other: Android cuts the maskable one to its own shape. */
export const icons = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  {
    src: "/icon-maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
] as const satisfies readonly (typeof Icon)["Type"][];

/** The size that the header of a PNG states, as a manifest writes it. */
export function pngSize(bytes: Uint8Array): string {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return `${String(view.getUint32(16))}x${String(view.getUint32(20))}`;
}
