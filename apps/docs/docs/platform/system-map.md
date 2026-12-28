---
sidebar_position: 2
sidebar_label: System overview
---

# System overview

There are three places where things run, and one place where they are described.

```mermaid
flowchart TB
  subgraph git["GitHub: what should be"]
    WEB[websites]
    GAME[hakurei]
    MAC[machines]
    MAN[manifests]
    TAIL[tailnet]
  end
  subgraph cf["Cloudflare: public"]
    APPS[The web apps]
    DATA[(D1 and R2)]
    APPS --> DATA
  end
  subgraph home["At home: private"]
    HOSTS[Machines]
    NIS[Cluster nishir]
    KIS[Cluster kishar]
    HOSTS --> NIS & KIS
  end
  subgraph het["Hetzner"]
    SHA["Cluster shana, stopped for now"]
    BAK[(Backups)]
  end
  WEB -->|merge| APPS
  MAC -->|machines pull| HOSTS
  MAN -->|clusters pull| NIS & KIS & SHA
  TAIL -->|merge| NET[Private network]
  NET --- home
  NIS -->|creates| SHA
  NIS -->|copies data| BAK
```

Hakurei has no arrow: no cluster runs its server yet. You play it from the code.

## Who depends on what

| If this stops          | Then                                                     |
| ---------------------- | -------------------------------------------------------- |
| a machine at home      | its cluster moves the work to another one, where it can  |
| the whole home         | the services stop; the apps on Cloudflare go on          |
| Accounts               | nobody can sign in to an app; open sessions go on        |
| Cloudflare             | the apps stop; the services at home go on                |
| GitHub                 | nothing stops, but nothing new is deployed to the apps   |

Machines can also read their configuration from the studio's own forge, so a
GitHub outage does not block them.

## The two sign-ins

The apps and the private services have separate identities, on purpose:

- [Accounts](../products/identity-mesh.md) signs people in to the public apps.
- [Authelia](../infrastructure/identity-secrets.md) signs in to the services of
  the private network.

An account on one gives nothing on the other.

## Two organizations on GitHub

| Organization                                              | Holds                                  |
| --------------------------------------------------------- | -------------------------------------- |
| [shikanime-studio](https://github.com/shikanime-studio)   | the products: `websites` and `hakurei` |
| [shikanime-labs](https://github.com/shikanime-labs)       | the infrastructure and the tools       |

All of it is listed in [Repositories](./repositories.md).
