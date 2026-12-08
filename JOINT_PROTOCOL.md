# Quad-Kernel Joint Protocol (`JP-1`–`JP-10`)

<p align="center">
  <strong>English</strong> · <a href="JOINT_PROTOCOL_ZH.md">简体中文</a> · <a href="README.md">README</a> · <a href="configs/mcp_client_readonly.json">Mode A Read-Only</a> · <a href="configs/mcp_client_full.json">Mode A Full</a> · <a href="configs/shinobu_inbound_mcp.json">Shinobu Inbound</a> · <a href="LICENSE">License</a>
</p>

> **Contract Baseline**: `shinobu-suite` **`v0.1.0`** · **Author**: [`zanex-dev`](https://github.com/zanex-dev) · **Repo**: [`zanex-dev/mystes`](https://github.com/zanex-dev/mystes) · **Runtime**: Python `>=3.15` (`dependencies = []`) · **CLI**: `shinobu-suite`
> **License Boundary**: Public protocol specifications (`*PROTOCOL*.md`), MCP configuration templates (`configs/*.json`), and the frontend slot schema (`frontend/manifest.json`) are licensed under [MIT](https://spdx.org/licenses/MIT.html); retain the copyright and permission notice when copying or redistributing this specification, its templates, or substantial portions thereof. Except for this whitelist and third-party materials with their own notices, all other files remain under the **`PolyForm-Noncommercial-1.0.0`** Noncommercial Source-Available license ([`LICENSE`](LICENSE)); uses outside its Permitted Purpose require prior written authorization from zanex-dev. All `frontend/` implementation files other than `manifest.json` remain PolyForm NC.
> **MIT Notice**: Copyright (c) 2026 zanex-dev. Retain the copyright and permission notice when redistributing.

This specification defines the cross-kernel wire contracts, ownership invariants, headless daemon guarantees, pluggable external frontend slot, and optional ecosystem perimeter boundaries for assembling four orthogonal microkernels:

- **Mode A (Stdio-Isolated MCP Clients)**: isolates each kernel behind stdio JSON-RPC subprocesses configured via [`configs/`](configs/); an external HTTP observer may separately read `/api/suite/pulse` from a running suite daemon.
- **Mode B (Explicit In-Process Assembly & Headless Daemon)**: wires all four kernels once in a single process via [`quad_fusion.py`](quad_fusion.py), optionally exposed over loopback HTTP by [`shinobu_suite`](shinobu_suite/).

Mode A and Mode B are **mutually exclusive ownership arrangements** for a given data directory—never attach concurrent writers from both modes to the same SQLite stores.

```text
  External Frontend Slot (JP-9, opt-in)      Any External MCP Host (Mode A, JP-7)
    --frontend-dir / SHINOBU_FRONTEND_DIR      configs/mcp_client_{readonly,full}.json
                    │                                            │
    Bearer /api/suite/pulse + HTTP/SSE              stdio JSON-RPC 2.0 (2024-11-05)
                    ▼                                            ▼
  ┌────────────────────────────────────────┐   ┌───────────────────────────────────┐
  │ Mode B: shinobu-suite (pid.lock, JP-8) │   │ Mode A: Isolated Kernel Subprocs  │
  │  shinobu-core ◄── reiji / rasen / jizai│   │  shinobu │ reiji │ rasen │ jizai  │
  └────────────────────────────────────────┘   └───────────────────────────────────┘
                    ▲
                    │ Optional Zero-Import Perimeter (JP-10)
                    │  · acerola-orion (read-only telemetry & ops UI)
                    │  · agent-blindfold (inbound media shield) / kiss-shot (E2EE offload)
```

Authoritative single-kernel contracts:
- **Shinobu (`shinobu-core`)**: [PROTOCOL.md](https://github.com/zanex-dev/shinobu/blob/main/PROTOCOL.md) · [FRONTEND_PROTOCOL.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md)
- **Reiji-Maigo (`reiji-maigo`)**: [PROTOCOL.md](https://github.com/zanex-dev/reiji-maigo/blob/main/PROTOCOL.md)
- **Rasen-Fuukin (`rasen-fuukin`)**: [PROTOCOL.md](https://github.com/zanex-dev/rasen-fuukin/blob/main/PROTOCOL.md)
- **Jizaihou (`jizaihou`)**: [PROTOCOL.md](https://github.com/zanex-dev/jizaihou/blob/main/PROTOCOL.md)
- **Optional Acerola-Orion (`acerola-orion`)**: [PROTOCOL.md](https://github.com/zanex-dev/acerola-orion/blob/main/PROTOCOL.md)

---

## JP-1: Baseline Compatibility Matrix, Unidirectional DAG & Clean-Room Isolation

| Repository / Distribution | Baseline | Responsibility | CLI / Home Env |
| :--- | :---: | :--- | :--- |
| [`zanex-dev/shinobu`](https://github.com/zanex-dev/shinobu) (`shinobu-core`) | `1.6.0` | Host orchestration, frozen L0 prefix, append-only conversation memory, HTTP/SSE | `shinobu` / `SHINOBU_HOME` |
| [`zanex-dev/reiji-maigo`](https://github.com/zanex-dev/reiji-maigo) | `0.4.0` | Dual-tier working memory, bitemporal cards, evidence & three-bee curation | `reiji` / `REIJI_MAIGO_HOME` |
| [`zanex-dev/rasen-fuukin`](https://github.com/zanex-dev/rasen-fuukin) | `0.7.0` | Prospective intentions, read-only staging sandbox, attention gate & tail whispers | `rasen` / `RASEN_FUUKIN_HOME` |
| [`zanex-dev/jizaihou`](https://github.com/zanex-dev/jizaihou) | `0.9.0` | Guarded four-tier execution waterfall, JRP/1.1 state slots & 0-token signals | `jizai` / `JIZAIHOU_HOME` |
| [`zanex-dev/mystes`](https://github.com/zanex-dev/mystes) (`shinobu-suite`) | `0.1.0` | Joint protocol, MCP templates, explicit assembly, daemon & frontend slot | `shinobu-suite` / `SHINOBU_SUITE_HOME` |

- **Zero Core Dependencies**: Runtime requires Python `>=3.15`; `pyproject.toml` declares `dependencies = []`. Install the four kernels separately or place sibling checkouts beside this repository so `_ensure_sibling_repos_on_path()` can resolve them and clear empty namespace shadows without installing packages or discovering optional fifth kernels.
- **Unidirectional Dependency DAG**: Extensions mount strictly toward public kernels (`jizaihou` → `{rasen-fuukin, reiji-maigo, shinobu-core}`; `{reiji-maigo, rasen-fuukin}` → `shinobu-core`). Integration must not modify upstream kernel business logic or introduce external transport frameworks. Neither `shinobu-core` nor `shinobu-suite` may directly import optional perimeter packages.
- **Clean-Room Gate**: Non-exempt files in `shinobu-suite` must contain zero hardcoded local user home paths, zero optional-perimeter package taint, zero `urllib` network downloader references, and valid UTF-8. Both `doctor()` and clean-room unit tests exempt only root-level overview/protocol docs (`README.md`, `README_ZH.md`, `JOINT_PROTOCOL.md`, `JOINT_PROTOCOL_ZH.md`, and legacy `JOINT_GUIDE*.md`) plus VCS/build/runtime directories (`.git/`, `.suite-home/`, `_versions/`, `__pycache__/`, `.pytest_cache/`, `build/`, `dist/`, `.venv/`, `*.egg-info/`). All source files, JSON configs, scripts, and nested Markdown files remain strictly scanned.

Source anchors: [`pyproject.toml`](pyproject.toml), [`quad_fusion.py`](quad_fusion.py) (`_ensure_sibling_repos_on_path`), [`shinobu_suite/cli.py`](shinobu_suite/cli.py) (`doctor`), [`tests/test_suite.py`](tests/test_suite.py) (`test_purity_and_package_contract`).

---

## JP-2: MCP Wire Contract, Read-Only Semantics & Anti-Recursion

- **Wire Framing**: JSON-RPC `2.0`, MCP protocol version `2024-11-05`, UTF-8 NDJSON, with a conservative cross-server frame ceiling of **`8 MiB`** (Shinobu and Jizai cap frames at `8 MiB`; Reiji and Rasen cap at `16 MiB`).
- **Channel Separation**: Keep MCP stdio, JRP/1.1 loopback state slots, and in-process Python hooks strictly separate. Diagnostics and logs must never pollute MCP `stdout`.
- **Handshake Verification**: Clients must verify both the initialized `protocolVersion` and advertised `tools/list`. Note that Shinobu's inbound client may backfill an omitted version field, so that field alone does not prove an explicit server version declaration.

| Server Invocation | Advertised Tools | Read-Only & Disk-Write Boundary |
| :--- | :---: | :--- |
| `shinobu mcp-serve` | `5` | Proxy to an already-running Shinobu daemon; `chat` / `remember` perform writes |
| `reiji mcp --read-only` | `6` of `8` | SQLite read-only mode; zero local data writes |
| `jizai mcp --read-only` | `13` of `26` | Zero target-application mutation; local audit receipts / SQLite state may still be written |
| `rasen mcp` / `rasen mcp --include-v2` | `5` / `7` | Writes intention and tick state; no `--read-only` flag |

- **Fail-Closed & Anti-Recursion**: Unknown permission tiers or ambiguous execution states must halt downstream writes. Never configure `shinobu mcp-serve` inside that same Shinobu host's `mcp_servers.json`; self-directed `shinobu_chat` calls cause infinite recursion and lock contention.

Source anchors: single-kernel MCP sections, [`configs/`](configs/), Shinobu `shinobu_core/mcp/client.py` (`McpStdioClient`, `McpClientManager`).

---

## JP-3: Frozen L0 Prefix, Tail Context Budget & Source Trust

- **Immutable L0 Prefix**: Assembly and plugins must leave each kernel's frozen L0 system prefix byte-identical. Byte stability prevents prefix invalidation but does not guarantee a specific backend KV-cache hit rate.
- **Bounded Tail Injection**: In Mode B, `open_quad_fusion` defaults to `trailing_max_bytes=4096` and `before_turn_consume=False`. Shinobu admits or drops complete tail blocks by UTF-8 byte length (counting separators and built-in recall) while always preserving raw user input and frozen L0. A zero budget preserves the original prompt and leaves Rasen whispers unconsumed; when a budget is active and `before_turn_consume=None`, the host supplies `consume=False`.
- **Deterministic Tail Order**: Reiji and Rasen register at priority `100` in that order; explicit Jizai copilot context injection registers at priority `110`.
- **Observation Is Not Authority**: Flattened model-visible tail text is purely observational context—never an authorization source. Write-back, intent compilation, and action approval must read raw `done.user_message` and trusted call context. Tool handlers receive raw credential arguments, which must be redacted before event or turn persistence.

Source anchors: [`quad_fusion.py`](quad_fusion.py) (`open_quad_fusion`, `attach_jizai_copilot_block`), [`smoke_quad_fusion.py`](smoke_quad_fusion.py) (cases 1–3), Shinobu Protocol `LT-3`.

---

## JP-4: Partial Failures, Domain Receipts & `outcome_unknown` Circuit Breaker

- **Independent Stores (No 5th Coordinator DB)**: The four SQLite stores remain independent with no distributed transaction coordinator. Replay producers must supply stable operation IDs and consumers must deduplicate inside local transactions. Passing per-store audit checks does not certify cross-store semantic consistency.
- **MCP Error Gating**: `McpClientManager.build_tool_specs()` may convert `isError` or transport exceptions into error text while the host tool event remains `ok=True`. Dependent downstream writes must gate on `is_mcp_tool_error()` or `parse_mcp_domain_receipt()`. After stdio EOF, reconnect through the host rather than assuming a bound client closure self-recovers.
- **Ambiguous Execution Circuit Breaker**: Jizai `execution_state="outcome_unknown"` strictly forbids automatic retry or blind visual fallback. The rule breaker transitions to `blocked_unknown` and reports `outcome_unknown_blocked`. Operators must inspect external side effects before explicit reset (via rule update or trigger recreation per Jizai's single-kernel contract; this suite does not persist breaker state across process restarts).

Source anchors: [`quad_fusion.py`](quad_fusion.py) (`extract_mcp_error`, `is_mcp_tool_error`, `parse_mcp_domain_receipt`), [`smoke_quad_fusion.py`](smoke_quad_fusion.py) (case 5), Jizai Protocol §2.2 / §3.4.

---

## JP-5: Domain Mapping, Live Probe Evidence & Timeout Boundaries

- **Domain Mapping**: `map_jizai_domain_to_memory()` preserves `proj`, `infra`, `research`, `companion`, `life`; maps `reality`, `cdp`, `process`, `window`, `memory_slot`, `signal` to `infra`; and falls back to `proj` for unrecognized values.
- **Evidence & Interception**: Reiji evidence spans must record actual turn indices returned by `append_turn()`, never estimated offsets. Execution vetoes belong in Jizai `policy_guard`, not fault-isolated `before_act` hooks; `rasen.turn.ingested` is strictly a post-compile notification.
- **Live Probe Evidence**: Attach `JizaiRasenPlugin` explicitly to the active sandbox and enforce live telemetry via `require_live_probe_briefing()`: `has_delta` must be strictly `True`, `raw_facts` must be a mapping, and errors or status values in `{default_ready, timeout, error, busy, circuit_open, invalid_result, cancelled, closed}` are rejected. `default_ready` signifies the absence of live probe evidence. The helper does not independently authenticate telemetry origin or enforce an exhaustive positive-status allowlist.
- **Timeout & Thread Semantics**: Rasen defaults are `3.0s` probe timeout, `16` total / `2` per-target in-flight probes, max depth `6`, `1024` items, `65536` fact bytes, and `30.0s` circuit cooldown after `3` consecutive timeouts. Uninterruptible worker threads cannot be forcibly killed; cooperative probes must observe cancellation. Do not assume a universal hook timeout—Shinobu hooks execute synchronously and serially.

Source anchors: [`quad_fusion.py`](quad_fusion.py) (`map_jizai_domain_to_memory`, `require_live_probe_briefing`), [`smoke_quad_fusion.py`](smoke_quad_fusion.py) (cases 4 & 6), Rasen Protocol §3.4, Jizai Protocol §4.

---

## JP-6: Resource Ownership, Deterministic Lifecycle & Recovery Points

- **Single In-Process Owner**: Each database below `<home>` has exactly one engine/store owner per process: `shinobu/memory.db`, `reiji_maigo/reiji_maigo.db`, `rasen_fuukin/rasen_fuukin.db`, and `jizaihou/jizaihou.db`. `ReijiCardBridge` shares the existing `ReijiMemoryEngine` instead of opening a second writable engine. Explicit assembly disables automatic plugin discovery and uses synchronous Reiji scribing and Rasen ingestion.
- **Deterministic Shutdown**: Use `QuadFusionSession` as a context manager. `close()` is idempotent, releases resources in ownership order—copilot unsubscribe → Shinobu store → Shinobu kernel (tearing down attached plugins) → Rasen engine → card bridge → Reiji engine—and attempts every step before re-raising the first error. Construction-failure cleanup is best-effort and preserves the original exception without rolling back committed SQLite writes.
- **Atomic Recovery Points**: For Reiji and Rasen, back up and restore database snapshots, vault/key material, and external audit anchors together as a single recovery point. On audit anchor mismatch, preserve evidence and alert—never auto-resign. Verify each kernel's audit chain and seals independently. The daemon must drain active HTTP requests before closing underlying SQLite engines.

Source anchors: [`quad_fusion.py`](quad_fusion.py) (`QuadFusionSession.close`, `open_quad_fusion`), [`shinobu_suite/cli.py`](shinobu_suite/cli.py) (`serve`), Reiji / Rasen security protocol sections.

---

## JP-7: Mode A — Stdio-Isolated MCP Clients & Config Templates

- **Config Profiles (`configs/`)**:
  - [`mcp_client_readonly.json`](configs/mcp_client_readonly.json): Reiji and Jizai observation profile (subject to JP-2 disk-write rules).
  - [`mcp_client_full.json`](configs/mcp_client_full.json): mounts all four kernels as isolated stdio MCP servers.
  - [`shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json): mounts only the three peer servers (`disabled=false`, `timeout_sec=15.0`) for copying into `<SHINOBU_HOME>/mcp_servers.json` in an inbound-host setup; do not combine with duplicate in-process mounts on the same host.
- **Home Isolation**: Replace `<SHINOBU_HOME>`, `<REIJI_MAIGO_HOME>`, `<RASEN_FUUKIN_HOME>`, and `<JIZAIHOU_HOME>` with dedicated runtime paths. Rasen receives the same `REIJI_MAIGO_HOME` as Reiji. Start `shinobu serve --home <SHINOBU_HOME>` before launching `shinobu mcp-serve`; apply `SHINOBU_DISABLE_PLUGINS=1` to the daemon process itself when suppressing plugin auto-discovery (proxy environment variables do not reconfigure an already-running daemon).
- **HTTP Observation Boundary**: External HTTP observers may separately query authenticated `GET /api/suite/pulse` against a running Mode B suite daemon (JP-8). Neither a standalone Shinobu daemon nor Mode A JSON templates implement `/api/suite/pulse` or HTTP-to-MCP transport bridging.

Source anchors: [`configs/`](configs/), [`tests/test_suite.py`](tests/test_suite.py) (`test_mode_a_configs_and_stdio_with_mode_b_daemon`).

---

## JP-8: Mode B — Explicit Assembly, Headless Daemon & Single-Writer Lock

- **Explicit Assembly (`open_quad_fusion`)**: Constructs Reiji, shared `ReijiCardBridge`, Rasen, Jizai, and Shinobu in one process, attaches each plugin exactly once, wires sandbox probes and Jizai copilot tail context, and defaults inference to `MockEngine` (replace explicitly for production models). Setting `read_only=True` restricts Reiji/Jizai writes without guaranteeing zero disk writes across Rasen or the entire assembly.
- **CLI & Home Precedence**: Entry points are `shinobu-suite` (`shinobu_suite.cli:main`) and `python -B -m shinobu_suite`. Commands `init`, `start`, `stop`, `status`, and `doctor` accept `--home` and `--json`. Home precedence is `--home` > `SHINOBU_SUITE_HOME` > `~/.shinobu-suite`. `init` creates the four kernel directories and writes metadata-only `suite.json` if absent (not a runtime settings loader). Convenience scripts [`scripts/install.ps1`](scripts/install.ps1) and [`scripts/start.ps1`](scripts/start.ps1) default to repo-local `.suite-home`.
- **Loopback Daemon**: `start` accepts `--host` (`127.0.0.1`, `localhost`, or `::1`; all bindings currently resolve to IPv4 `127.0.0.1`), `--port` (`0..65535`, default `18790`, `0` selects a free port), `--foreground`, and `--frontend-dir`. Background launch logs to `<home>/daemon.log`, waits up to `20s`, and starts with heartbeat disabled.
- **Installation & Readiness**: Windows `install.ps1` and macOS/Linux `install.sh` validate Python 3.15+ and pip and install with `--no-deps --no-build-isolation --editable`. Windows `-Port` / `-FrontendDir` launches `app.ps1` (`-Foreground` selects `start.ps1`); Unix `--start` launches `app.sh`. Windows CMD launch/stop entries and PowerShell `app.ps1` share version discovery; shortcuts target the CMD entries. Background readiness matches a one-use `SHINOBU_SUITE_START_NONCE` in atomic state plus a live daemon PID, allowing Windows venv launcher and daemon PIDs to differ. `doctor`, `status`, and `stop` remain available with missing cores. Discovery checks the source parent, cwd, cwd's parent, and `MYSTES_WORKSPACE` for `shinobu`/`shinobu-public`, `reiji-maigo`, `rasen-fuukin`, and `jizaihou`; installed `site-packages` is never scanned as a source checkout unless `pyproject.toml` and `shinobu_suite/` are both present.
- **Single-Writer Lock (`single-writer`)**: Acquired via exclusive creation of `<home>/runtime/pid.lock`; runtime state is published atomically via `runtime/state.tmp` → `runtime/state.json`. Duplicate starts are rejected without stealing locks or signalling unrelated PIDs. `status` distinguishes `running`, `stopped`, and `stale_or_starting` (a transient empty lock is never treated as confirmed running). `stop` verifies matching PID and loopback endpoint before issuing authenticated `POST /api/suite/stop`, waits up to `20s` for both lock removal and process exit, and clears stale metadata only when the recorded PID is absent.
- **Read-Only Pulse (`GET /api/suite/pulse`)**: Requires the daemon Bearer token and serializes via `chat_lock` against chat/state operations holding that lock. Returns strictly `frontend`, `active_episode_id`, and four `cores` entries containing counts and health booleans—never conversation bodies or tokens, and with zero file, WAL, audit, or stale-slot writes (reads Jizai counters directly without calling slot-discovery cleanup). This endpoint is a local suite snapshot, not `orion.pulse.v1` and not a global lock against unrelated external writers.

Source anchors: [`quad_fusion.py`](quad_fusion.py), [`shinobu_suite/cli.py`](shinobu_suite/cli.py), [`shinobu_suite/process.py`](shinobu_suite/process.py), [`shinobu_suite/runtime.py`](shinobu_suite/runtime.py), [`scripts/`](scripts/).

---

## JP-9: External Frontend Slot Protocol

**Upstream authority:** Shinobu's native [FRONTEND_PROTOCOL.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md) / [FRONTEND_PROTOCOL_ZH.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md), also licensed **`MIT`**, defines the frontend Harness contract. `shinobu_core.ui.frontend_slot` and `DaemonServer` implement it natively; `shinobu-suite` inherits it without a parallel protocol.

The inherited contract covers safe static serving (traversal/symlink rejection with `403 {"error": "unsafe_or_missing_static_file"}`, Windows-safe MIME, `HEAD`, single-byte-range `206` / `416`), reserved routes (`/api/*`, `/v1/*`, `/v1`, `/health`, `/state`, `/events`, `/chat`, `/sleep`, `/mcp`, and permanent built-in `/ui` fallback), Bearer authentication and immediate `#token=` cleanup, and the complete HTTP/SSE wire contract. This includes `/chat` and `/events` two-channel cancellation via `/api/chat/cancel`, duck-typed numeric/ISO `Event.ts` parsing (`LT-1`), the 5×5 companion state machine, and existing companion extension ports `/api/compat`, `/v1/*`, `/api/avatar`, `/api/tts`, and `/api/bubble`. Its **Non-Goals** also apply: frontends must not rewrite frozen L0 or inject local vector memory/competing history, and must not pile edge state-machine monitoring panels onto the companion stage.

**Mystes Delta — suite-specific additions:**

1. **Startup Selection Precedence** (resolved once at daemon construction; restart to change sources):
   1. Explicit CLI flag `--frontend-dir <DIR>`
   2. Environment variable `SHINOBU_FRONTEND_DIR`
   3. Bundled [`frontend/manifest.json`](frontend/manifest.json) with `"active": true` by default for `app`, `start`, and all scripts
   4. Shinobu's built-in console (`render_console_html()`) if inactive, missing, damaged, or unsafe; `/ui` always remains available.
   The suite supplies its bundled directory as `frontend_manifest_dir`, replacing the single-core home manifest location. Argument/environment sources need no manifest. An invalid higher-priority directory falls back to built-in without trying lower priorities. The safe entry is always `index.html`; only literal `"active": true` activates a manifest, and other manifest fields are descriptive.
2. **Suite Routes**:
   - `GET /api/suite/pulse` (JP-8) requires Bearer authentication, serializes through `chat_lock`, and is strictly read-only with zero writes. A frontend supporting both standalone Shinobu and Mystes must gracefully fold this optional view into standalone mode on authenticated `404`, without blocking chat or repeatedly polling the missing route. `401` requires refreshed credentials.
   - `POST /api/suite/stop` requires Bearer authentication and signals graceful suite shutdown.
3. **UI Responsibility**: The companion stage and conversation experience belong in the external frontend slot. Multi-kernel operations/quota/cache telemetry and cold-vault controls may optionally live in `acerola-orion` (JP-10). Both surfaces remain decoupled; do not add an edge state-machine monitoring sidebar to the companion.

Source anchors: upstream [`shinobu_core/ui/frontend_slot.py`](https://github.com/zanex-dev/shinobu/blob/main/shinobu_core/ui/frontend_slot.py) and `DaemonServer`; suite [`shinobu_suite/daemon.py`](shinobu_suite/daemon.py) (`SuiteHandler`, `SuiteDaemon`), [`shinobu_suite/runtime.py`](shinobu_suite/runtime.py) (`select_frontend`, `pulse`), [`frontend/manifest.json`](frontend/manifest.json), [`tests/test_suite.py`](tests/test_suite.py).

---

## JP-10: Optional Ecosystem Perimeter, V1 Non-Goals, V2 Extension Slot and Conformance

### 10.1 Optional Operational Sidecar — `acerola-orion` (`v2.5.0`)

`acerola-orion` is strictly optional and pluggable—never a suite dependency and never imported directly by `shinobu-core` or `shinobu-suite`. Removing any Orion integration must leave the four core kernels completely functional.

- **Mounting & Disable Controls**: Orion's optional Shinobu plugin mounts via `shinobu.plugins: orion` (exposing tool `orion_pulse_status`; not auto-discovered by Mode B); Orion's UI bridge mounts inside Orion via `acerola_orion.plugins: shinobu_bridge`. Active disable switches are `ACEROLA_ORION_DISABLE_PLUGINS` / `ACEROLA_ORION_DISABLED_PLUGINS` (entries `shinobu_bridge` / `ShinobuBridgePlugin`) on Orion and `SHINOBU_DISABLE_PLUGINS` / `SHINOBU_DISABLED_PLUGINS` (entry `orion`) on Shinobu.
- **Read-Only Telemetry**: `acerola-orion pulse --json --home DIR` and `acerola-orion mcp --read-only --home DIR` (tools `orion_pulse`, `orion_eoq_status`) bypass plugin discovery, never create a home directory, read Ledger via `mode=ro&immutable=1` without forcing WAL checkpoints, and never write back to Orion Vault/Ledger or mutate frozen host L0. Cached snapshots do not certify live connectivity.
- **UI Bridge Transport & Bounds**: Reads explicit `endpoint_path` or `<base>/runtime/endpoint.json` (`home` > `SHINOBU_HOME` > `SHINOBU_SUITE_HOME/shinobu` > `~/.shinobu`). Connects only to numeric loopback `127.0.0.1` / `::1` (`localhost` normalized to `127.0.0.1` without DNS), validates port `1..65535`, optional consistent HTTP URL, and non-empty newline-free Bearer token. Enforced bounds: JSON **`1 MiB`**, SSE frame **`64 KiB`**, connect timeout **`0.25s`**, SSE read budget **`0.5s`**, and monotonic bubble cooldown **`60s`** (at most 1 bubble request in flight). Radar bubbles emit fixed allowlisted phase/token text (`source="external"`, `label="acerola_orion"`, `respect_quiet=true`); echoes matching label **or** source are ignored, muted/cooldown drops are never replayed, and HTTP `401`/`403` halts observation. Explicit UI approval/cancel actions are distinct from read-only observation; automatic radar bubbles are the sole documented write exception toward Shinobu.

### 10.2 Optional Orthogonal Security Perimeter (Zero Runtime Coupling)

Two sibling repositories optionally wrap the outer boundary of an agent environment without any import or runtime dependency on `shinobu-suite`:
- **Inbound Media Firewall — [`agent-blindfold`](https://github.com/zanex-dev/agent-blindfold) (`v1.2.0`)**: enforces local personal-media isolation via host `PreToolUse` hooks strictly outside this suite's process graph.
- **Outbound Cloud Offload — [`kiss-shot`](https://github.com/zanex-dev/kiss-shot) (`v1.3.0`)**: provides `AES-256-GCM` end-to-end encrypted inference offloading over untrusted cloud GPUs at explicit worker/engine boundaries.

### 10.3 V1 Non-Goals & V2 Reserved Slot (`Filter / Denoiser`)

- **V1 Non-Goals**: V1 targets asynchronous personal assistant workflows rather than bulk raw ingestion into long synchronous coding sessions. It does not provide multi-tenant public hosting, distributed cross-store transactions, or cross-kernel semantic compression.
- **V2 Extension Slot**: Cross-kernel semantic filtering, denoising, and multi-plugin token-budget arbitration are reserved for the **V2 `Filter / Denoiser`** layer, aligned with each single-kernel `PROTOCOL.md`.

### 10.4 Executable Conformance Verification

Any compliant installation, derivative, or external frontend integration must pass all three offline checks from the repository root:

```powershell
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest tests/test_suite.py -v
python -B -m shinobu_suite doctor --home <initialized-home> --json
```

- `smoke_quad_fusion.py` runs 6 offline fusion cases (including 4 counterexamples covering L0/budget, MCP error gating, live probe rejection, and `outcome_unknown` breaker).
- `tests/test_suite.py` verifies the bilingual protocol certificate, clean-room scanners, real Mode A stdio handshakes, Mode B daemon lifecycle, `chat_lock`-serialized `/api/suite/pulse`, frontend priority & traversal `403` enforcement, and `single-writer` locking.
- `shinobu_suite doctor` verifies all four kernels are importable, initialized home directories exist, single-writer lock state is healthy, and repository clean-room pollution is empty.
