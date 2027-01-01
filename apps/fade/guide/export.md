---
position: 25
group: Work through a shoot
---

# Export photos

Exporting draws a photo with its edits as a new file. The original isn't
changed.

## Export one photo

1. Press the icon **Export** under the tools, or on a phone **Export** in the
   row under the photo. It opens beside what you have open, and folds again with
   the **−** beside its name.
2. Choose the [format](#choose-a-format).
3. Choose the [size](#choose-the-size), or leave it full.
4. Under **Export to**, press where it goes: **This device**,
   [**Boites**](#export-to-boites), [**A Transfert link**](#send-photos-with-a-link)
   or [**A sortie**](#send-photos-to-a-sortie).

The file keeps the camera, the lens and the exposure, except in a WebP. It
leaves out where the photo was taken.

## Choose a format

| Format  | Good for                                       | Bits        | HDR |
| ------- | ---------------------------------------------- | ----------- | --- |
| JPEG    | sending and posting: it opens everywhere       | 8           | yes |
| JPEG XL | keeping: small files, or **Lossless**          | 8 to 16     | yes |
| AVIF    | new browsers and phones: the smallest files    | 8 to 12     | yes |
| TIFF    | print, and going on in another editor          | 8, 16 or 32 | yes |
| PNG     | a copy that loses nothing and opens everywhere | 8 or 16     | yes |
| WebP    | websites                                       | 8           | no  |

Many programs can't open JPEG XL yet. When a photo has too many pixels for an
AVIF, Fade says so.

What a format can't do is greyed out. Your choice comes back with a format that
can do it.

## Choose the size

**Full** keeps every pixel. Press **2048** or **1080** for a screen or a
post: that is how many pixels the longest side gets. For another size, type it
in **Longest side**. A photo is never made larger than it is, and the panel says
how many pixels it will have.

## Choose the colors

**Color space** says which colors the file has room for. **sRGB** is right for
the web and for whatever you are not sure of. **Display P3** has the stronger
colors of new screens and phones. **Adobe RGB** is what many printers want.
**Rec. 2020** and **ProPhoto RGB** have the most room, for more editing: take 16
bits with them, or skies get steps.

The strongest colors are only there when the photo has them. A RAW file does,
and a JPEG doesn't.

## Export in HDR

**HDR** keeps what is brighter than white, for screens that can show it.

1. Make parts of the photo brighter than white: raise the exposure or the whites
   until they look burnt out on your screen.
2. Press **Export**, and turn on **HDR**.
3. Choose the **room above white**. Each stop is twice as bright. Two are enough
   for most photos.

A photo with nothing above white looks the same with HDR and without. Fade's own
preview stops at white, so look at the file on an HDR screen.

A JPEG in HDR is a usual photo with a second one inside, which says how bright
each place is. A program that doesn't know of it shows the usual photo.

## Go on in another editor with layers

A TIFF can have each of your steps as a layer, with its name and its mask.

1. Press **Export**, and choose the format **TIFF**.
2. Turn on **Layers**, and export.
3. Open the file in an editor that reads Photoshop's layers. GIMP 3 does. Many
   others show the finished photo, which is in the file too.

The layers are pictures: another editor can hide a step, or change its mask and
how strong it is, but not its sliders. A crop is no layer, as all of them are
cropped. Where a step makes a masked place brighter than white, the layers
together can look a little different from the finished photo.

Before you send such a file, know that whoever gets it sees the photo as it was
before your retouching. It is also several times larger: a photo of 26
megapixels with five steps can take 800 MB. If a phone or an older computer
can't do it, choose a smaller size. A TIFF in HDR has no layers.

## Put a watermark on your photos

A watermark is a text or a logo on every photo that leaves Fade, in any format
and also when you send a link.

![A name in the corner of a photo, and the settings of the watermark beside it.](./images/watermark.webp)

1. Open **Export**, and in it **Watermark**.
2. Choose **Text** and write it, or choose **Logo** and a picture. A PNG or an
   SVG without a background looks best.
3. Drag it on the photo to a side, a corner or the middle, or choose its
   **Position**.
4. Set its **Size**, its **Margin** to the side and its **Opacity**.

You see it on the photo as it will be in the file. Its size goes by the photo,
so it looks the same on a small one. It is remembered in this browser for all
projects, and **None** takes it off again. Your edits don't have it, and neither
does the TIFF that Fade saves beside a photo.

With **Logo** and no picture chosen, Fade doesn't export and says so, so that no
photo leaves without your logo by mistake.

In a TIFF with layers, it is the layer on top. Without that one, whoever gets
the file has the photo without a watermark.

If you don't need it, turn off the [module](./modules.md#turn-modules-off)
**Watermark**, and it is gone from there.

## More options

Press **More options**, under the size.

- **File name:** write what you like. `{name}` is the name of the photo,
  `{number}` counts the photos of one export, and `{date}` is today. The panel
  shows what the first file will be called. Several photos are numbered if
  nothing else tells them apart.
- **Sharpening** makes edges clearer in the file. Use **Low** or **Standard**
  for screens, and **High** for print. The preview doesn't show it.
- **Resolution** tells a print program how large the photo is on paper. It
  changes no pixel.
- **Metadata** is what the file says of the photo: the camera, lens and
  exposure, and [what you can change in
  Info](./choose-photos.md#change-what-a-photo-says), as it is there now. Keep
  all of it, only the author and the copyright, or none. The location goes
  along only if you choose **All with location**. Any other choice leaves it
  out, also one that the camera wrote.

Fade remembers all of it for the next export.

## Export an earlier version

1. Choose the version in **Versions**, on the left of the photo. On a phone,
   press the clock at the top first.
2. The photo shows that version. Export it as usual.

The file is always the photo as you see it. With several photos chosen, each is
exported in the version that it shows itself.

## Export several photos

1. [Choose the photos](./edit-several-photos.md#choose-the-photos). `Ctrl`+`A`
   chooses all. Only those you chose are exported.
2. Press **Export**. Above the places to export to, it says how many photos go.
3. Choose the format and the size, and export.
4. Choose a folder. You do this once, and no file in it is replaced.

A browser that can't open folders downloads the photos one by one. A photo that
fails is counted, and the others go on.

## Send photos with a link

1. Choose the photos, or leave it at the one on screen.
2. Press **Export**, then **A Transfert link**. The first time, press **Connect
   Transfert**, and allow Fade to send for you.
3. Change the name, or add a message, a password or an end if you want to.
4. Write handles or email addresses to send it to and press **Send**, or press
   **Get a link**.
5. Copy the link, or share it from your phone. Press **Done** to go on where you
   were.

Anyone with the link can download the photos until it ends. In
[Transfert](https://transfert.shikanime.studio/guide/manage-links) you can change
or delete it. All the files of one link can be 100 MB together, and at most 50.
Closing the window before the link is ready sends nothing.

## Send photos to a sortie

Everyone on a [sortie](https://sorties.shikanime.studio/guide) gets the photos
there, and is told once.

1. Choose the photos, or leave it at the one on screen.
2. Press **Export**, then **A sortie**. The first time, press
   **Connect Sorties**, and allow Fade to send to your sorties.
3. Choose the sortie. The one nearest to today is chosen already.
   If you are on none yet, give it a title there and press **Plan the sortie**.
4. Press **Send**. Closing the window before the end sends nothing.

If Sorties may not use Transfert for you yet, Fade says so. Press **Allow
sending with Transfert**, and accept in the window that opens. The photos then go
by themselves.

At most 50 photos go at a time, and 100 MB together. They are deleted
[after seven days](https://sorties.shikanime.studio/guide/share-files).

## Find an export again

In **Versions**, the version you exported [says when](./versions.md#see-which-version-you-exported),
and whether the photo has changed since. Choose it to see the photo as you sent
it out, and export it again from there. To find it faster later,
[pin it](./versions.md).

## Export to Boites

Press **Boites**. The first time, allow Fade to keep files there. If you use
another [drive](./sync-drive.md), the button has its name. The photo goes in the
folder `Fade/Exports`. It never replaces an earlier export.

When the drive doesn't answer, the export is kept in this browser, and Fade
sends it once the drive is back and Fade is open. Until then, don't clear the
site's data. A folder that Fade never saw needs the drive the first time.
