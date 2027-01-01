---
position: 21
group: Work through a shoot
---

# Connect a camera

Connect a Sony or Fujifilm camera with a cable, and each photo you take is in
your project a moment later, on a large screen. This takes a computer with macOS
or Linux. It doesn't work on a phone, a tablet or Windows yet.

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
   [Nix](https://nixos.org/download/). Leave the terminal open. The first time, a
   page opens: sign in, and press **Allow**.
4. The browser may ask whether Fade can reach other apps on this computer: allow
   it.
5. Connect the camera with its cable, and turn it on.

Fade names the camera once it is ready. Press the shutter, and the photo goes in
the project that is open.

You can connect several cameras at once, also while you shoot. There is nothing
to choose: each one that Fade says is ready sends its photos.

To stop, press **Disconnect the camera** in the same place. Connect it again
after you refresh the page.

## Look at the photos as they come

Each new photo opens by itself, whichever camera took it, so leave one open to
see it large. When you go
to another photo, or choose several, Fade stays there. Go back to the newest
one, and the next photos open by themselves again.

Each new photo starts with the edits of the one before it. Edit one, and the next
ones look like it. With several cameras, it is the one before it from the same
camera, as each camera has colors of its own.

## Where your photos are

- **On the card of the camera.** Fade never deletes anything there.
- **In this browser**, as with **Choose photos**. They take up room on your
  computer. If there is none left, the warning sign at the top says so, and the
  photos wait on your computer until Fade can take them.

## What your photos are called

Photos are called after their camera and the time, such as
`X-T4 2027-01-01 09-30-05.RAF`, and not as on the card. So a RAW and its JPEG
are one photo in Fade, and two cameras never mix. The time is the one of the
camera: set all clocks the same to have the photos in order.

## When no camera is found

- Check that the camera is on, and didn't go to sleep. If it turns itself off
  while you shoot, set a longer time for that in its menu.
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
