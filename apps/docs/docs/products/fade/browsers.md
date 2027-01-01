---
position: 9
label: Browsers
---

# What Fade needs of a browser

Fade tries each of these when it starts. Where one is missing, its button is
greyed, and the sign beside it says what helps. People never have to know this
table.

The number is the first version that has it. **Some** means only on some
computers.

| Feature                     | Chrome, Edge | Chrome on Android | Firefox  | Firefox on Android | Safari on Mac | iPhone, iPad |
| --------------------------- | ------------ | ----------------- | -------- | ------------------ | ------------- | ------------ |
| See and export edits        | 113          | 121               | some 141 | no                 | 26            | 26           |
| Open a folder               | 86           | 132               | no       | no                 | no            | no           |
| Notice new photos in it     | 133          | no                | no       | no                 | no            | no           |
| Add single photos           | 86           | 109               | 111      | 111                | 26            | 26           |
| Keep projects and edits     | 79           | 48                | 44       | 48                 | 10.1          | 10.3         |
| Choose where an export goes | 86           | 132               | no       | no                 | no            | no           |
| Export as WebP              | 79           | 69                | 105      | 105                | no            | no           |
| Ask for an edit in words    | some 148     | no                | no       | no                 | no            | no           |

`browsers.spec.ts` of Fade compares this table with the data of
[MDN](https://github.com/mdn/browser-compat-data), and fails when a browser has
learned something.

## What each one is for

| Feature                     | What Fade calls                           | Without it                                  |
| --------------------------- | ----------------------------------------- | ------------------------------------------- |
| See and export edits        | WebGPU, in a worker                       | photos open, but without their edits        |
| Open a folder               | `showDirectoryPicker`                     | people choose photos, and Fade keeps copies |
| Notice new photos in it     | `FileSystemObserver`                      | people add the new photos by hand           |
| Add single photos           | the private file system of the site       | only folders can be opened                  |
| Keep projects and edits     | IndexedDB                                 | nothing is there on the next visit          |
| Choose where an export goes | `showSaveFilePicker`                      | exports go to the downloads                 |
| Export as WebP              | `convertToBlob` and `toBlob`              | JPEG and PNG are left                       |
| Ask for an edit in words    | `LanguageModel`, the model of the browser | it takes an account at a provider           |

- A private window of Firefox refuses the private file system. Fade then keeps
  the photos in IndexedDB, until the window is closed.
- In Firefox, WebGPU is only there on Windows and on Macs with Apple silicon.
- Any browser can have WebGPU and refuse a graphics card that it doesn't know.
- The model of the browser is not in Edge. Chrome has it only on computers with
  enough memory and room.

A folder of [another device](./architecture.md#folders-of-other-devices) needs
`RTCPeerConnection` and `WebSocket`, which every browser has. Only the device
that has the folder needs `showDirectoryPicker`.

## What was found in someone's browser

Ask them for the report. In Fade, they switch on **Troubleshooting** in
**Modules**, then open **Settings**, **Troubleshooting** and press **Copy
report**. It has a line for each feature, with the reason where one doesn't work,
and nothing about their photos.
