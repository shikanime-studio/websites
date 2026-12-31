import assert from "node:assert/strict";
import { crc32 } from "node:zlib";

const Line = 0x02014b50;
const Close = 0x06054b50;
const CloseLength = 22;

/** What one line at the end of a zip says of a file. */
function lineAt(zip: DataView, at: number) {
  assert.equal(zip.getUint32(at, true), Line, "This is not a zip");
  const [name = 0, extra = 0, comment = 0] = [28, 30, 32].map((from) =>
    zip.getUint16(at + from, true),
  );
  return {
    sum: zip.getUint32(at + 16, true),
    size: zip.getUint32(at + 20, true),
    name: { from: at + 46, to: at + 46 + name },
    offset: zip.getUint32(at + 42, true),
    next: at + 46 + name + extra + comment,
  };
}

/**
 * What is in a zip, by name and in order, for a test. It trusts the zip, which
 * has no comment at its end and whose files are kept as they are.
 */
export function unzipped(bytes: Uint8Array): Map<string, Uint8Array> {
  const zip = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const close = bytes.length - CloseLength;
  assert.equal(zip.getUint32(close, true), Close, "This is not a whole zip");
  const files = new Map<string, Uint8Array>();
  let at = zip.getUint32(close + 16, true);
  for (let left = zip.getUint16(close + 10, true); left > 0; left -= 1) {
    const { sum, size, name, offset, next } = lineAt(zip, at);
    const start =
      offset +
      30 +
      zip.getUint16(offset + 26, true) +
      zip.getUint16(offset + 28, true);
    const contents = bytes.subarray(start, start + size);
    const named = new TextDecoder().decode(bytes.subarray(name.from, name.to));
    assert.equal(crc32(contents), sum, `${named} is damaged`);
    files.set(named, contents);
    at = next;
  }
  return files;
}
