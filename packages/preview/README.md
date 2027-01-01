# @shikanime-studio/preview

Shows any file: photos, RAW or not, video, sound, PDF and text. A file that
cannot be shown gets an icon and says so. Boites, Fade, Sorties and Transfert
use it.

```tsx
import { FileThumbnail, PreviewGallery } from "@shikanime-studio/preview";
```

| Part                               | Shows                                        |
| ---------------------------------- | -------------------------------------------- |
| `FileThumbnail`                    | a small picture of a file, or its icon       |
| `FilePreview`                      | a file as large as there is room for         |
| `PreviewGallery`                   | several files, and the one that is open      |
| `PreviewDialog`, `PreviewLightbox` | one file, in a window or on the whole screen |
| `NoPreview`, `FileIcon`            | a file that cannot be shown                  |

A `FileSource` is where the bytes come from: a file of this computer, or an
address. `mediaTypeOf` and `kindOf` say what a file is by its name and type. A
server can import them alone, from `@shikanime-studio/preview/media-type`.

A server that sends files takes their headers from
`@shikanime-studio/preview/file-headers`, which let no file run as a page, and
reads which part is asked for with `@shikanime-studio/preview/byte-range`.

The app imports `@shikanime-studio/preview/styles.css` once.
