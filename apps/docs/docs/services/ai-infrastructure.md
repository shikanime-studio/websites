---
sidebar_position: 2
---

# AI infrastructure

The inference plane is the most engineered corner of the platform: two
consumer mini PCs with laptop-class iGPUs serve frontier-scale quantized
models locally, fronted by an mTLS gateway that can fall back to remote
providers. This page follows one request from silicon to tokens — and
records why each layer exists.

## Hardware floor

| Fact                | Value                                             |
| ------------------- | ------------------------------------------------- |
| Nodes               | `kushira`, `sashina` — Minisforum MS-S1 Max       |
| APU                 | AMD Strix Halo, Radeon 8060S iGPU (gfx1151)       |
| Memory              | 128 GiB LPDDR5X **unified**, no VRAM split       |
| GPU memory model    | GTT, the Graphics Translation Table — GPU shares host RAM |
| Allocatable to k8s  | ~116 GiB per node of a 125 GiB capacity          |
| Scheduling label    | `node.kubernetes.io/instance-type: minisforum-ms-s1` |

The single design fact everything else derives from: **unified memory**.
The 8060S and the CPU share one 128 GiB GTT pool, so "VRAM" is a
policy decision, not a hardware boundary. A model that fits RAM can be
served. Anything else must be quantized or routed elsewhere.

## Serving path — live shape, Dec 2026

```mermaid
flowchart TB
  C["clients / hermes agents"] -->|"sk-infer key<br/>+ client cert"| GW
  subgraph gwp["apps/inference — Envoy AI Gateway"]
    GW["Gateway inference<br/>100.93.92.39 tailnet"]
    GW --> CTCP["SecurityPolicy<br/>apiKey + TLS client auth"]
    CTCP --> AIR["AIGatewayRoute"]
    AIR -->|"header x-ai-eg-model"| SEL["model → backend<br/>selection + failover"]
  end
  SEL --> HF
  SEL -->|"fallback tier"| REM["nous · openrouter · remote providers"]
  subgraph hfp["apps/halogen-flash — LLM plane"]
    HF["halogen-flash-0/1<br/>peonist halogen-flash-server"]
    HF -->|"port 8731 OpenAI schema<br/>session-affinity x-sks-session-id"| ENG
  end
  subgraph node["one Strix Halo node"]
    ENG["engine container<br/>80Gi request<br/>vision tower enabled"]
    ENG -->|"w4b checkpoint<br/>~68 GiB locked"| RAM["128 GiB unified GTT"]
    RAM --> WEIGHTS["weights"]
    RAM --> KV["KV pool"]
    RAM --> ACT["activations"]
    RAM -->|"ROCm /dev/kfd /dev/dri"| GPU["8060S gfx1151"]
  end
  SEL --> LC
  subgraph emp["apps/llama-cpp — embeddings"]
    LC["llama-cpp-0<br/>llama-server"]
    LC -->|"Qwen3-Embedding-4B Q6_K<br/>n-gpu-layers 999"| RAM
  end
```

## Memory dataflow, layer by layer

1. **Weights arrive** via an init prefetch into a local-path PVC
   (`cache-huggingface`, 128–256 GiB) — `qwen38-flash-next-w4b.hgn`
   is 115.5 GiB including the multi-token-prediction MTP sidecar and
   tokenizer. The engine
   container itself makes **no outbound connections**. No runtime
   downloads happen. The cache claim is mounted at the default HF path.
2. **Vision tower** runs inside the same engine: the StatefulSet sets
   `HALOGEN_VISION_TOWER=1`, so the qwen3.8-flash engine serves image
   inputs alongside text.
3. **Weights lock** ~68 GiB of the node's unified memory from the w4b
   checkpoint plus the KV pool reservation. The k8s memory request is 80 GiB
   so the scheduler reserves practically the whole node. VPA was scoped
   to CPU only in #2711 — memory is pinned, not autoscaled. One engine
   per node: `podAntiAffinity` on `kubernetes.io/hostname` across the
   2-replica StatefulSet.
4. **Decode** runs on the iGPU over ROCm (`/dev/kfd`, `/dev/dri`
   device mounts). Unified memory means zero host→device copies: the
   GPU dereferences host RAM directly.
5. **KV cache** shares what weights leave free — context length and
   concurrency trade directly against model size inside one pool.
   Sessions are pinned to a pod via `x-sks-session-id` header affinity
   (`BackendTrafficPolicy halogen-flash-affinity`) so a conversation's
   KV stays warm on the node that built it.
6. **Requests** enter through the tailnet-only Gateway VIP, present a
   client certificate — bare probes die at TLS with `000`, by design —
   plus a gateway-issued `sk-infer` key, and carry
   `x-ai-eg-model` for route selection.

## History: why this shape

The **Ollama era, 2024** was single-model serving on the cluster. PVs
moved around by hand, and "GPU node" scheduling appeared for the first
time.

The **llama.cpp single node era, 2025 to 2026** ran `llama-server` per
model, with GGUFs prefetched by init containers into emptyDir.
`models-preset.ini` mapped gateway model names to local files.

The **RPC pair experiment, Sep 2026** bridged two llama.cpp processes
over RPC as `rpc-head` + `rpc-worker`, with macvlan `br1` attach and
chunked prefill tuning, to pool both Halos for one model. It was a deep
effort: health probes on pod IPs, cache on local-path, RPC-peer alerts.
The verdict was workable but prefill-bound — long prompts starved
decode.

The **halogen-flash cutover, Sep 30 in #2703** adopted peonist
`halogen-flash-server` from a live evaluation in #2701. It delivered
**10–20× prefill, 3× decode, 13× lower TTFT** — time-to-first-token —
**at 32K depth** vs the RPC baseline, on a *single* node. The RPC pair
was removed the same day, and final removal landed Oct 6 in #2774. The
route for `qwen/qwen3.8-flash` points at halogen with nous/openrouter as
fallback tiers.

The **llama-cpp residual role, Oct 12 in #2875** scaled it to one
replica, embeddings only. #3117 shrank the model to
`qwen/qwen3-embedding-4b` (Q6_K, `n-gpu-layers 999` = fully offloaded
to the iGPU) on Oct 23. LLM serving is halogen's job now.

The lesson the platform took: on unified-memory APUs the bottleneck is
prefill bandwidth, not weight capacity — an engine built for the memory
model beats clustering general-purpose servers.

## Gateway plane (`apps/inference`)

`Gateway/inference` (ns `shikanime`) authenticates clients by API key.
`SecurityPolicy/inference-apikey` checks gateway-issued keys from
`Secret/inference-key`, one key per client identity. Upstream provider
keys are NOT client credentials — they 401. TLS client-cert validation
is configured on the EnvoyProxy listener plane.

`AIGatewayRoute` is a multidoc of seven routes: the single route hit
the 15-rule cap, so #3564 split it per provider and #3565 folded the
pieces back into one file. The gateway runs the Envoy ai-gateway Helm
chart at 1.3.0 (#3556). Each rule maps the `x-ai-eg-model` header to a
backend chain, each with `modelNameOverride`:

- `default` — catch-all `.*` → nous → openrouter
- `mistral` — `mistralai/mistral-large` → mistral → nous → openrouter
- `qwen` — `qwen3.8-flash` → halogen-flash → nous → openrouter;
  `qwen3-embedding-4b` → llama-cpp → nous → openrouter; plus
  `qwen3.6-35b-a3b` and `qwen3.8-27b` on the remote tiers
- `z-ai` — `glm-5.3-flash` and `glm-5.4` → z-ai-openai → nous →
  openrouter
- `google` — four `gemini-4-*` variants → google → nous → openrouter
- `openai` — four `gpt-6*` variants → openai → nous → openrouter
- `deepseek` — three `deepseek-*` variants → deepseek → nous →
  openrouter

Read `aigatewayroute.yaml` for the live table.

`Backend`/`AIServiceBackend` CRs resolve each tier: halogen via headless
svc :8731. Remote providers use their own key-injecting
`BackendSecurityPolicy`s.

On timeouts, `AIGatewayRoute` rules set `request: 0s`, disabled, so
generation length is unbounded at the route. The llama-cpp HTTPRoutes
carry the 600 s cap instead.

Known edges: the ai-gateway MCP proxy cannot handshake with Z.ai's
Streamable-HTTP servers (manifests#1894, closed not_planned), so
`/mcp/z-ai/*` bypasses the proxy entirely — the `z-ai-mcp` HTTPRoute
rewrites each server path straight to api.z.ai with credential
injection. Anthropic-schema backends are only reachable
via `/anthropic/v1/messages`. There is no OpenAI-to-Anthropic
translation.

## Observability

VMServiceScrape on halogen `/metrics` (60 s), `HalogenFlashDown`
VMRule, llama-cpp dashboard re-pinned, Envoy dataplane SLI rules with
gateway-name relabeling — the inference plane is fully on the fleet
dashboard stack (see [Observability](./observability)).
