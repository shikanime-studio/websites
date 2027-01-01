---
position: 21
group: Work through a shoot
---

# Connect a camera

Connect a Sony or Fujifilm camera with a cable, and each photo you take is in
your project a moment later, on a large screen. This takes a computer with macOS
or Linux. It doesn't work on a phone, a tablet or Windows yet.

> **Note:** While **Connect a camera** is gray on your computer, Fade can't be
> connected yet. It waits for a new way to sign in.

## Set up the camera

Cameras use their cable for several things, and you choose which in their menu.
The names differ a little from model to model.

- **Fujifilm:** set **Connection mode** to **USB tether shooting auto**.
- **Sony:** set the USB connection to **PC Remote**, called **Remote Shooting**
  on newer models. Then set **Still Img. Save Dest.** to **PC+Camera**.
  Otherwise the photos may not be on your card.

## Start a shoot

1. Sign in to your account at the top right of Fade.
2. Over all photos, press **Add photos** and then **Connect a camera**. For a
   new shoot, press **New project** and choose **Connect a camera** there.
3. Copy the command that Fade shows, and run it in a terminal. It needs
   [Nix](https://nixos.org/download/). Leave the terminal open.
4. The browser may ask whether Fade can reach other apps on this computer: allow
   it.
5. Connect the camera with its cable, and turn it on.

Fade names the camera once it is ready. Press the shutter, and the photo goes in
the project that is open.

To stop, press **Disconnect the camera** in the same place. Connect it again
after you refresh the page.

## Look at the photos as they come

Each new photo opens by itself, so leave one open to see it large. When you go
to another photo, or choose several, Fade stays there. Go back to the newest
one, and the next photos open by themselves again.

To give each photo a preset as it comes, switch on [Watch for new
photos](./finish-a-shoot.md#while-you-still-take-photos).

## Where your photos are

- **On the card of the camera.** Fade never deletes anything there.
- **In this browser**, as with **Choose photos**. They take up room on your
  computer. If there is none left, the warning sign at the top says so, and the
  photos wait on your computer until Fade can take them.

A Sony camera doesn't tell Fade the names of its files. They are called after
the time instead, such as `20270101093005-0000.ARW`, and a RAW and its JPEG are
two photos in Fade. To have one of each, set the camera to send only the RAW or
only the JPEG.

## When no camera is found

- Check that the camera is on, and didn't go to sleep.
- Look at [its USB setting](#set-up-the-camera) again. Turn the camera off and on
  after you change it.
- Close other apps that use the camera, such as Capture One, Lightroom or the
  maker's own. Only one app can have it at a time. This is the same for a second
  tab with Fade.
- Try another cable. Some only charge.

## What's next

- [Rate and filter photos](./choose-photos.md)
- [Edit several photos](./edit-several-photos.md)
- [Organize photos in projects](./projects.md)
