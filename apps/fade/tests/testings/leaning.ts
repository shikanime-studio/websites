import type { FolderFile } from "./folder";
import sharp from "sharp";

/** The same photo, as if the camera had leaned by so much. */
export async function leaning(
  { bytes }: FolderFile,
  name: string,
  degrees: number,
): Promise<FolderFile> {
  const upright = await sharp(bytes).autoOrient().toBuffer();
  const { width, height } = await sharp(upright).metadata();
  const turned = await sharp(upright).rotate(degrees).toBuffer();
  const around = await sharp(turned).metadata();
  // Without the corners that turning it leaves empty.
  const [across, down] = [width * 0.85, height * 0.85].map(Math.round);
  return {
    name,
    bytes: await sharp(turned)
      .extract({
        ...{ width: across!, height: down! },
        left: Math.round((around.width - across!) / 2),
        top: Math.round((around.height - down!) / 2),
      })
      .jpeg({ quality: 92 })
      .toBuffer(),
  };
}
