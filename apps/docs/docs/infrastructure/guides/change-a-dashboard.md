---
sidebar_position: 4
---

# Change a dashboard

Dashboards are files in Git. A change made in Grafana itself is lost.

1. In [`dashboards`](https://github.com/shikanime-labs/dashboards), edit the
   JSON file.
2. Open a pull request, and merge it.
3. Tag a version.
4. In `manifests`, raise that version, and merge.

Flux then loads the new dashboard in Grafana.
