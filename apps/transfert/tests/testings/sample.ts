import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";

/** One file of every kind, sent and received by the tests. */

export interface SampleFile {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

const photo = readFileSync(
  new URL("../../../fade/tests/e2e/fixtures/_DSC0455.JPG", import.meta.url),
);

/** As much of a RAF as it takes to find the JPEG in it. */
function rafAround(jpeg: Buffer): Buffer {
  const header = Buffer.alloc(148);
  header.write("FUJIFILMCCD-RAW ");
  header.writeUInt32BE(header.length, 84);
  header.writeUInt32BE(jpeg.length, 88);
  return Buffer.concat([header, jpeg, Buffer.alloc(1024 * 1024)]);
}

/** A second of silence. */
function silence(): Buffer {
  const rate = 8000;
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + rate, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(rate, 40);
  return Buffer.concat([header, Buffer.alloc(rate, 128)]);
}

export const Script = "<script>document.title = 'taken over'</script>";

export const samples: readonly SampleFile[] = [
  { name: "photo.jpg", mimeType: "image/jpeg", buffer: photo },
  // Browsers do not know the type of a RAF.
  { name: "photo.RAF", mimeType: "", buffer: rafAround(photo) },
  { name: "音.wav", mimeType: "audio/wav", buffer: silence() },
  { name: "page.html", mimeType: "text/html", buffer: Buffer.from(Script) },
  { name: "all.zip", mimeType: "application/zip", buffer: Buffer.from("PK") },
];

/** The link they are behind, once the seed has run. */
export const SampleId = "samplesamplesample00";
