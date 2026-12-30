---
position: 13
group: Make a photo better
---

# Ask for an edit

Say what you want, such as "warmer, with softer shadows", and Fade moves the
sliders for you. An AI model does this, and there are two ways to have one:

- **The model of your browser** runs on your own device, so your words and photos
  are not sent anywhere. Chrome has one, on a computer that is powerful enough.
- **A key of your own** lets Claude or Gemini answer, in any browser where Fade
  [can edit photos](./index.md#supported-browsers). You get the key from
  Anthropic or Google, who may charge you for what you ask.

Without either, the field is gray and says why.

## Get the model of the browser

The first time, Chrome has to download the model. It takes several gigabytes, and
Chrome wants 22 GB of free space for it. All websites share it, so other sites
may have had it downloaded already.

1. Open a photo and press **Ask for an edit** in the bar at the top.
2. Press **Download the model**, and wait until the field appears.

## Use a key of your own

1. Open **Settings**, and go to **Ask for an edit**.
2. Choose **Claude** or **Gemini**, and press **Get a key**. Make one there, and
   set a limit to what it can spend.
3. Paste it under **Key**, and press **Add the key**. Fade asks the provider if
   the key works, which costs nothing, and keeps it only if it does.

The first model in the list costs the least. Choose a larger one if it
misunderstands you.

Where the browser has a model too, that one still answers. Turn on **Always use
my key** to change that.

What you write and where the sliders are goes straight to the provider, and not
to us. The photo and its name are not sent. The key stays in this browser, and is
not synced. Anyone who can use this browser can use it, so press **Forget my key**
on a computer that you share.

## Ask

1. Type what you want in the field under the photo, and press Enter.
2. Look at what was changed next to the answer, such as **Light: Exposure 0.30**.
   Press one to go to that slider and change it further.
3. Press **Undo** to take back all of it at once.

Go on from there with "a bit less" or "but keep the colors": the model remembers
what you asked of this photo just before.

Press the square to stop it. If you move a slider yourself while it works, it
stops too, and your change stays.

Each step is also a version in **Versions**, named after **Assistant**.

## What it can't do

- It can't see the photo. It only knows where the sliders are, so it can't judge
  whether a photo is too dark.
- It edits the whole photo, not a part of it. For that, [add a
  step](./edit-photos.md) yourself.
- It leaves out tools with many sliders, such as curves and color wheels.
- It can misunderstand you, the small model of the browser above all.
  That is what **Undo** is for.

## What's next

- [Connect an assistant](./assistant.md), such as Claude, that can see your
  photos.
- [How asking works](https://docs.shikanime.studio/products/fade/architecture/#asking-for-an-edit),
  for developers
