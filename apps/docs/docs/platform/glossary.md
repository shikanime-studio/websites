---
sidebar_position: 5
---

# Glossary

Look up the names and the words that these pages use.

## Names

| Name                                          | What it is                                                          |
| --------------------------------------------- | ------------------------------------------------------------------- |
| **nishir**, **kishar**, **shana**, **anshar** | the [clusters](../infrastructure/clusters.md)                       |
| **automata**                                  | the main [agent](../services/agents.md), and the name it signs with |
| **fleet**                                     | all the [machines](../infrastructure/machines.md)                   |
| **studio**, **labs**                          | the two GitHub organizations: products, and infrastructure          |

## Infrastructure

| Word                 | Meaning                                                                          |
| -------------------- | -------------------------------------------------------------------------------- |
| **NixOS**            | a Linux whose whole configuration is code                                        |
| **nix-darwin**       | the same idea for a Mac                                                          |
| **comin**            | runs on a machine, watches Git and applies the machine's configuration           |
| **RKE2**             | the Kubernetes distribution of the clusters                                      |
| **knix**             | the studio's NixOS module that sets up RKE2                                      |
| **Flux**             | runs in a cluster, watches Git and applies what it finds                         |
| **Kustomize**        | puts Kubernetes files together: a base, options and changes for one cluster      |
| **Cluster API**      | lets one cluster create and look after another                                   |
| **tailnet**          | the private network, made with Tailscale                                         |
| **Tailscale Funnel** | makes one service of the tailnet reachable from the internet                     |
| **Envoy Gateway**    | receives requests for an app and applies its rules                               |
| **Longhorn**         | storage that keeps copies of a volume on several machines                        |
| **CloudNativePG**    | runs PostgreSQL databases on Kubernetes                                          |
| **PCA**, **PRA**     | French for the plan that keeps things going, and the one that brings them back   |
| **RTO**              | how long a service may be gone                                                   |
| **RPO**              | how much of the latest work may be lost                                          |
| **sops**             | encrypts secrets so that they can be kept in Git                                 |
| **Alchemy**          | describes cloud resources in TypeScript                                          |

## Apps

| Word               | Meaning                                                                            |
| ------------------ | ---------------------------------------------------------------------------------- |
| **Worker**         | a program that runs on Cloudflare; each app is one                                 |
| **Workers Builds** | builds and deploys an app at Cloudflare when `main` changes                        |
| **D1**, **R2**     | Cloudflare's database and file storage                                             |
| **OpenID Connect** | the standard with which an app asks Accounts or Authelia who someone is            |
| **Effect**         | the TypeScript library that the apps use for server calls and state                |
| **WebGPU**         | lets a web page use the graphics card; Fade needs it                               |
| **RAW**            | what the camera's sensor saw, before it is made into a picture                     |

## AI and agents

| Word                | Meaning                                                                           |
| ------------------- | --------------------------------------------------------------------------------- |
| **Hermes Agent**    | the program that the agents run on                                                |
| **A2A**             | agent to agent: how one agent gives work to another                               |
| **MCP**             | gives an agent tools, such as reading dashboards                                  |
| **Honcho**          | remembers what agents and people talked about                                     |
| **skill**           | written instructions that an agent reads for one kind of task                     |
| **unified memory**  | memory shared by the processor and the graphics chip; it decides the size of a model |
| **embedding**       | a text turned into numbers, so that similar texts can be found                    |

## Working

| Word    | Meaning                                                                                       |
| ------- | --------------------------------------------------------------------------------------------- |
| **SEP** | Shikanime Enhancement Proposal, written before a large change                                 |
| **PR**  | pull request: a change offered for review                                                     |
