---
position: 4
---

# History

Shikanime Studio began as a fan site in 2011, long before it had apps or its own
machines. This page tells how it got here, and why its clusters look the way
they do.

```drawing
HistoryTimeline
```

## 2011: a fan site

Shikanime Studio first appeared in November 2011, as a website about anime run
by the Shika'team. In 2012 the team made music videos, a fanzine and a video
intro, and in September it started a web radio, Shika'Dio. Its logo was a red
radio mast, and the site linked to Radionomy, a service that hosted web radios.
In November the studio drew its own logos for Radionomy, YouTube, Dailymotion,
Rutube, Facebook and Twitter. The radio's address,
`radionomy.com/shika-dio`, stood even on the site's error pages.

The site also moved more than once: its first host lost its domain name in July
2012, and another host broke down in October.

The idea behind the name still holds: people don't give themselves a name. They
get it from what they do for others.

## 2013: a team to play for

In September 2013 the studio began to sponsor an esport team, the Skylight
Project. It looked for League of Legends players, and aimed high: the LCS, the
top league, in 2014.

## 2014: the cube, and the first streams

In January 2014 the first screens for a Twitch channel were ready. In May,
Skynek Evolution had match screens for its own series, the Skynek Champion
Serie.

By September 2014 the studio had the name スタジオシカニメ in Japanese, and its
cube logo, the one it still uses.

```drawing
StudioBanner
```

## 2015: the wolves

Tricky Wolves was a League of Legends team with Shikanime as owner and general
manager, and the studio and Skynek Evolution as partners. Its motto was "sweet
hunters of the night". By October it was "Don't just win, dominate".

The studio drew for others too: overlays for other streamers, and the banner of
Cosplay Circle, a group on Facebook. Its words コスプレを文化に mean "make
cosplay a culture". Ten years later, cosplay became a large part of the studio.

## 2016: from player to coach

In January 2016 Shikanime analyzed games for Exception Gaming. In February came
Team Elemento, as its coach, with written guides on what to do before a game and
during it.

One more team left only its logo, a dark squid on a yellow shield: Team Eppix,
from 2018 or before.

## 2019: the turn to code

In 2019 and 2020 the work turned to code: a game server in Elixir, then a first
project in C++ for VTubers.

## 2022: one Raspberry Pi

Nishir began as k3s, a small Kubernetes, on a Raspberry Pi, with files applied
by hand. What was in Git and what was running soon differed. That is where the
first rule comes from: **Git is the only way in.**

## 2023: Infinity Horizons

Infinity Horizons was a second venture, for people who love anime, comics and
games. After six months of work on it alone, two things were missing: other
people, and a manifesto that says why before what. Its motto stayed with the
studio:

> Where ideas collide and imagination soars, we are proud dreamers on a mission
> to make them a reality.

Japan Expo that year, the second visit in almost ten years, showed how much that
community had grown. The first plan was clothes for every day, made with
independent illustrators.

Read more in
[Between Where We Are and Where We Aspire To Be](https://shikanime.medium.com/between-where-we-are-and-where-we-aspire-to-be-829d10b45507).

## 2024: from one machine to a cluster

In August 2024 Shikanime Studio became a company that gave advice on technology,
with AI and data as its strengths. Meanwhile, its machines were growing too.

### Backups in layers

It began with a loss: an old disk was wiped, with memories still on it. In the
setup that followed, each layer covers what the one before could not.

```drawing
BackupLayers
```

- **Syncthing** kept the files the same on every device.
- **Tailscale** connected the devices on any network.
- **The Raspberry Pi** was always on, so a device could catch up while the
  others were off.
- **Longhorn** sent a copy to cloud storage every day. The copies at home were
  lost twice.

Read more in
[The Data Hoarder's Guide to Backup Bliss](https://shikanime.medium.com/the-data-hoarders-guide-to-backup-bliss-52dae106c6a1).

### A second machine

One small computer was no longer enough. Adding a second one taught more than
running the first:

- **The SD card was too slow.** etcd, the cluster's database, could not keep up,
  and took the whole cluster down. Moving it to a hard drive fixed that.
- **Two machines are not safer than one.** The cluster needs more than half of
  its machines to agree.
- **Storage bills by the request.** Longhorn's calls were about 80% of the cloud
  bill, so the backups moved to Scaleway.

```drawing
ClusterMajority
```

Read more in
[From Single to a Kubernetes Cluster](https://shikanime.medium.com/from-single-to-a-kubernetes-cluster-b592178d545a).

### Machines in Nix

- Every machine became a NixOS configuration, and RKE2 replaced k3s. A machine
  that drifts puts itself back.
- Longhorn replaced disks tied to one machine. Volumes are now copied and can be
  restored. The lesson that stayed: a volume can grow but not shrink, so start
  small.

## 2025: people first

By March 2025 the studio asked another question than at its start: no longer how
to build something, nor what to build, but who it is for.

```drawing
PeopleFirst
```

Cosplay and photography were a large part of that change: 62 photoshoots, almost
10,000 photos, and the people met along the way.

Read more in
[The Dream That Won't Die](https://shikanime.medium.com/3-the-dream-that-wont-die-5d2bc6d72955).

### More services

Media, sign-in, the forge and messages moved in. One machine served an AI model
with Ollama, without sign-in or a fallback.

In June, the first KubeCon in Japan was about the same problems at a larger
scale: asking for devices such as graphics cards, and placing work on the right
machine.

Read more in
[KubeCon Japan 2025](https://shikanime.medium.com/kubecon-japan-2025-ai-hpc-autoscaling-scheduling-37b4b580c667).

## 2026: the apps

- **Fade** began in January, to edit photos in the browser.
- **Accounts** came in October: one sign-in for every app.
- **Transfert** and **Sorties** followed in December, to send the photos and to
  plan the day they are taken.

[Products](../products/index.md) lists them all.

### Gateways and inference

- **One gateway per app.** Each app has its own Envoy gateway and its own
  address on the private network. A bad change breaks one app, not all.
- **One AI gateway.** Before, every client had its own keys for each AI
  provider. Now they ask one gateway, which picks a local model or a provider.
- **Local models, three times.** Two machines first shared one model over the
  network, which was slow. An engine on a single machine replaced that, then
  Gufo replaced it, with one copy of the model on each machine.
- **More clusters.** `shana` is made by `nishir` at Hetzner. The Raspberry Pis
  left `nishir` for a cluster of their own, `kishar`.
- **The agent hub left its virtual machine.** It is now an ordinary app of the
  cluster.
- **Databases with an operator.** CloudNativePG runs PostgreSQL in two copies
  and saves every change outside the home.
