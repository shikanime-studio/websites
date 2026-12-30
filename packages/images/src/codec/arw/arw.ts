import type { ImageDataView } from "../img";
import type { Tags } from "../tiff-directory";
import { ExifDataView } from "../exif/exif";
import { readDirectory } from "../tiff-directory";

/** An ARW is a TIFF file with tags of Sony's own. */
export const ArwTag = {
  width: 0x0100,
  height: 0x0101,
  bits: 0x0102,
  compression: 0x0103,
  photometric: 0x0106,
  model: 0x0110,
  stripOffsets: 0x0111,
  orientation: 0x0112,
  stripLengths: 0x0117,
  tileWidth: 0x0142,
  tileHeight: 0x0143,
  tileOffsets: 0x0144,
  tileLengths: 0x0145,
  subDirectories: 0x014a,
  jpegOffset: 0x0201,
  jpegLength: 0x0202,
  curve: 0x7010,
  light: 0x7032,
  fringe: 0x7035,
  distortion: 0x7037,
  imageSize: 0x7038,
  /** Where the hidden directory is, how long it is, and what hides it. */
  hiddenOffset: 0x7200,
  hiddenLength: 0x7201,
  hiddenKey: 0x7221,
  /** Black and white balance, as older cameras order the colors. */
  oldBlack: 0x7300,
  oldBalance: 0x7303,
  black: 0x7310,
  balance: 0x7313,
  cropOrigin: 0x74c7,
  cropSize: 0x74c8,
  pattern: 0x828e,
  private: 0xc634,
} as const;

const LittleEndian = 0x4949;

/** Whether numbers of this file have their low byte first. */
export const isLittle = (view: DataView): boolean =>
  view.getUint16(0) === LittleEndian;

export class ArwDataView<T extends ArrayBufferLike>
  extends ExifDataView<T>
  implements ImageDataView
{
  getExif(): ExifDataView<T> | null {
    return this;
  }

  /** The first directory, which describes the photo. */
  getMainTags(): Tags {
    return readDirectory(this, this.getUint32(4, isLittle(this)), {
      isLittle: isLittle(this),
    }).tags;
  }
}
