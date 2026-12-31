import type { ResizeOptions } from "sharp";
import type { Plugin } from "vite";
import { basename } from "node:path";
import sharp from "sharp";

type Format = "avif" | "webp";

/** A file to make of a picture. */
interface Wanted {
  readonly source: string;
  readonly format: Format;
  readonly size: ResizeOptions;
}

/** One that was made, with the address that a page gets it by. */
interface Made {
  readonly src: string;
  readonly format: Format;
  readonly width: number;
  readonly height: number;
}

const asked = /\.webp\?[wh]=/;
const folder = "/@sized-pictures/";
const formats: readonly Format[] = ["avif", "webp"];

const make = async ({ source, format, size }: Wanted) =>
  sharp(source)
    .resize({ ...size, withoutEnlargement: true })
    .toFormat(format)
    .toBuffer({ resolveWithObject: true });

/** Every file that an address asks for, in the order of its formats. */
function wantedBy(id: string): readonly Wanted[] {
  const [source = "", query] = id.split("?");
  const params = new URLSearchParams(query);
  const listed = (name: string) => params.get(name)?.split(";") ?? [];
  const sizes = [
    ...listed("w").map((width) => ({ width: Number(width) })),
    ...listed("h").map((height) => ({ height: Number(height) })),
  ];
  const named = formats.filter((format) => listed("format").includes(format));
  return (named.length > 0 ? named : ["webp" as const]).flatMap((format) =>
    sizes.map((size) => ({ source, format, size })),
  );
}

const sourcesOf = (made: readonly Made[], format: Format) =>
  made
    .filter((one) => one.format === format)
    .map(({ src, width }) => `${src} ${String(width)}w`)
    .join(", ");

/** What an import gives. The app declares it in its `src/env.d.ts`. */
function givenFor(id: string, made: readonly Made[]) {
  const { src, width, height } = made.reduce((widest, one) =>
    one.width >= widest.width ? one : widest,
  );
  if (id.endsWith("&as=picture"))
    return {
      sources: Object.fromEntries(
        formats.map((format) => [format, sourcesOf(made, format)]),
      ),
      img: { src, w: width, h: height },
    };
  return id.includes("&as=meta") ? { src, width, height } : src;
}

/**
 * Makes pictures smaller, in the sizes and formats that their import asks for:
 * `scene.webp?w=960;1600&format=avif;webp&as=picture`. None becomes larger than
 * it is.
 */
export function sizedPictures(): Plugin {
  // The page and the server ask for the same ones.
  const files = new Map<string, ReturnType<typeof make>>();
  const fileOf = (wanted: Wanted) => {
    const key = encodeURIComponent(JSON.stringify(wanted));
    const file = files.get(key) ?? make(wanted);
    files.set(key, file);
    return { key, file };
  };
  return {
    name: "studio:sized-pictures",
    enforce: "pre",
    load: {
      filter: { id: asked },
      async handler(id) {
        const isServed = this.environment.mode === "dev";
        const made = await Promise.all(
          wantedBy(id).map(async (wanted): Promise<Made> => {
            const { key, file } = fileOf(wanted);
            const { data, info } = await file;
            const { format, source } = wanted;
            const name = `${basename(source, ".webp")}.${format}`;
            const src = isServed
              ? folder + key
              : `__VITE_ASSET__${this.emitFile({ type: "asset", name, source: data })}__`;
            return { src, format, width: info.width, height: info.height };
          }),
        );
        return `export default ${JSON.stringify(givenFor(id, made))}`;
      },
    },
    configureServer({ middlewares }) {
      middlewares.use(folder, (request, response, next) => {
        const file = files.get(request.url?.slice(1) ?? "");
        if (!file) return next();
        file.then(({ data }) => {
          response.end(data);
        }, next);
      });
    },
  };
}
