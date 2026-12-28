---
sidebar_position: 1
---

# Add a model

Clients ask the [inference gateway](../inference.md) for a model by name. To add
one, you give it a name and a list of places that serve it.

## Before you begin

[Set up your computer](../../contributing/get-started.md), and clone
`manifests`.

## Add a model from a provider

1. In `apps/inference/base/aigatewayroute.yaml`, add a rule with the name.
2. Under it, list the places in the order to try them.
3. Open a pull request, and merge it.

## Add a local model

1. [Add a service](../../infrastructure/guides/add-a-service.md) for the engine.
2. In its `components/inference/`, describe how the gateway reaches it.
3. Add a rule as for a provider, with the local engine first.

## Check it

Ask the gateway for the new name, and watch it on the **Inference** dashboard.
