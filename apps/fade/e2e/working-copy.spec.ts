import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const photo = readFileSync(
  new URL("./fixtures/_DSC0385.JPG", import.meta.url),
).toString("base64");

/**
 * Drives the real worker over the real private file system: unit tests only
 * cover a stand-in for the sync access handles this depends on.
 */
test("an edit reaches the photo on save and survives a lost tab", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const root = await navigator.storage.getDirectory();
    const target = await root.getFileHandle("photo.jpg", { create: true });
    const initial = await target.createWritable();
    await initial.write(bytes);
    await initial.close();

    const start = () => {
      const worker = new Worker("/src/workers/images.worker.ts", {
        type: "module",
      });
      let nextId = 0;
      const run = (kind: string, input: object) =>
        new Promise<any>((resolve, reject) => {
          const id = nextId++;
          const listen = ({ data }: MessageEvent) => {
            if (data.id !== id) return;
            worker.removeEventListener("message", listen);
            if (data.ok) resolve(data.output);
            else reject(new Error(data.error));
          };
          worker.addEventListener("message", listen);
          worker.addEventListener("error", (e) => reject(new Error(e.message)));
          worker.postMessage({ id, kind, input });
        });
      return { run, worker };
    };
    const photoInput = async () => ({
      file: await target.getFile(),
      mimeType: "image/jpeg",
    });

    const first = start();
    const opened = await first.run("open", await photoInput());
    const small = await first.run("edit", {
      session: opened.session,
      id: "model",
      value: "X",
    });
    const saved = await first.run("save", { session: opened.session, target });
    const smallSize = (await target.getFile()).size;

    const long = "A camera name that is far longer than the original one";
    await first.run("edit", {
      session: opened.session,
      id: "model",
      value: long,
    });
    first.worker.terminate();

    const second = start();
    // The browser frees the lost worker's file locks a moment later.
    let restored: any;
    for (let attempt = 0; !restored; attempt++) {
      try {
        restored = await second.run("open", await photoInput());
      } catch (error) {
        if (attempt === 20) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    await second.run("save", { session: restored.session, target });
    await second.run("close", { session: restored.session });

    const file = await target.getFile();
    const tags = await second.run("exif", await photoInput());
    const bitmap = await createImageBitmap(file);
    const copies = await root.getDirectoryHandle("working-copies");
    let left = 0;
    for await (const _ of (copies as any).keys()) left++;
    return {
      status: opened.status,
      small,
      saved,
      smallSize,
      originalSize: bytes.length,
      restoredStatus: restored.status,
      model: tags.find((tag: any) => tag.tagId === 0x0110).value,
      width: bitmap.width,
      left,
    };
  }, photo);

  expect(result).toMatchObject({
    status: "fresh",
    small: { ok: true, value: "X" },
    saved: { ok: true },
    smallSize: result.originalSize,
    restoredStatus: "restored",
    model: "A camera name that is far longer than the original one",
    left: 0,
  });
  expect(result.saved.bytesWritten).toBeLessThan(64);
  expect(result.width).toBeGreaterThan(0);
});
