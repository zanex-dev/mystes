# Mystes (`shinobu-suite`) — Quad-Kernel Assembly & Joint Protocol

<p align="center">
  <strong>English</strong> · <a href="README_ZH.md">简体中文</a> · <a href="JOINT_GUIDE.md">👤 3-Min Guide</a> · <a href="AGENTS.md">🤖 AI Auto-Setup (AGENTS.md)</a> · <a href="JOINT_PROTOCOL.md">📜 Protocol (JP-1..10)</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="LICENSE">License</a>
</p>

<p align="center">
  <a href="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml"><img src="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Python-%3E%3D3.15%20Stdlib-3776AB" alt="Python >=3.15 Stdlib" />
  <img src="https://img.shields.io/badge/Core%20Deps-0-059669" alt="0 Dependencies" />
  <img src="https://img.shields.io/badge/Code-PolyForm%20NC%201.0-e11d48" alt="Code: PolyForm NC 1.0" />
  <img src="https://img.shields.io/badge/Spec%20%26%20Templates-MIT-2563eb" alt="Spec & Templates: MIT" />
</p>

**Mystes (`shinobu-suite`)** is an all-in-one local setup kit that brings together **long-term memory, low-interruption proactive reminders, guarded software/computer actions, and an optional desktop companion UI** on your own machine — with no database server and zero third-party packages to install.

- **Four Local Capabilities in One Place**: Connects your host assistant (`shinobu`), long-term memory (`reiji-maigo`), condition-aware reminders (`rasen-fuukin`), and guarded local actions (`jizaihou`) cleanly — either as one local background service or as separate MCP tools.
- **Zero External Dependencies, Local-Only Data**: Runs purely on the Python standard library — no Docker, no external database, and your data stays in your own local folder.
- **Cost-Conscious & Swappable UI**: Designed to reuse chat cache instead of burning extra tokens, with four built-in visual themes you can enable or swap anytime (plus a safe built-in console fallback).
- **Quick Start**: Follow the [**3-Minute Turnkey Setup Guide (`JOINT_GUIDE.md`)**](JOINT_GUIDE.md) or jump to [Quick Start Commands](#quick-start) below; or hand [**`AGENTS.md`**](AGENTS.md) to your AI coding assistant to set everything up automatically.

> **⚠️ Early Prototype & Usage Boundaries**:
> 1. **Generation-1 Prototype**: Everything here works end-to-end, but this is still a **first-generation working prototype**, not a finished final product — expect substantial iteration and refactoring as real daily usage teaches us what to improve.
> 2. **Best Fit & Multi-Window Noise Limit**: Built for an asynchronous personal-assistant pace, **not for giant, dump-everything long-context workflows**. In particular, it **cannot yet handle the heavy process noise created when multiple chat and execution windows run in parallel inside the same workspace**. Rather than stuffing messy filtering logic into the four existing kernels, we left a clean slot for a separate next-generation **upstream denoiser (`V2 Filter`)** module.
> 3. For the exact technical boundaries and reserved extension slot, see [Quad-Kernel Joint Protocol (`JOINT_PROTOCOL.md`)](JOINT_PROTOCOL.md#jp-10-optional-ecosystem-perimeter-v1-non-goals-v2-extension-slot-and-conformance).

> 💡 **Reading Tip**: Everything above the divider is written in plain language so you can quickly see what this does and how to try it. Below the divider are deeper architecture, protocol, and security details. If any term or mechanism feels unfamiliar, just ask your AI assistant to explain it in plain English. If you are an **AI coding agent or system integrator**, jump straight to [AGENTS.md](AGENTS.md) and [JOINT_PROTOCOL.md](JOINT_PROTOCOL.md).

---

> **Technical Profile**: **Mystes** (密斯提斯, distributed as `shinobu-suite`) is a **Local-First, Cache-Locked Agent Microkernel Suite & Control Plane** — the zero-dependency assembly vessel, headless single-writer daemon, external frontend slot, and authoritative **Quad-Kernel Joint Protocol** (`JP-1`–`JP-10`) connecting four orthogonal Python 3.15+ microkernels without cross-kernel hard imports or a fifth coordinator database.

## Architecture at a Glance

```text
                    External Frontend Slot (JP-9, opt-in)
             [--frontend-dir / SHINOBU_FRONTEND_DIR / manifest.json]
                                      │
                   Bearer GET /api/suite/pulse + HTTP/SSE
                                      ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │  shinobu-suite (Mode B Single-Process Assembly · pid.lock daemon)   │
  │                                                                     │
  │  Host Runtime  ──► shinobu-core (v1.6.0 · Frozen L0 · HTTP/SSE)     │
  │                      ├── reiji-maigo  (v0.4.0 · Working Memory)     │
  │                      ├── rasen-fuukin (v0.7.0 · Prospective Intent) │
  │                      └── jizaihou     (v0.9.0 · 4-Tier Actuation)   │
  └─────────────────────────────────────────────────────────────────────┘
         ▲                                                      ▲
         │ Mode A alternative: stdio MCP JSON configs           │ Optional zero-import
         │ (configs/*.json · mutually exclusive writer)         │ perimeter (JP-10):
         │                                                      │  · acerola-orion (telemetry/UI)
   Any MCP Host                                                 │  · agent-blindfold (media shield)
  (Claude / Codex / AGY)                                        │  · kiss-shot (E2EE cloud offload)
```

---

## Core Compatibility Matrix

Install the four microkernels separately (or place sibling checkouts beside this repository for automatic editable discovery):

| Microkernel | Baseline | Role | Single-Kernel Contract |
| :--- | :---: | :--- | :--- |
| [`zanex-dev/shinobu`](https://github.com/zanex-dev/shinobu) (`shinobu-core`) | `1.6.0` | Host orchestration, frozen L0 prefix, append-only memory, HTTP/SSE, native frontend slot | [`PROTOCOL.md`](https://github.com/zanex-dev/shinobu/blob/main/PROTOCOL.md) · [`FRONTEND_PROTOCOL.md`](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md) · [`FRONTEND_GUIDE.md`](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE.md) |
| [`zanex-dev/reiji-maigo`](https://github.com/zanex-dev/reiji-maigo) | `0.4.0` | Dual-tier working memory, bitemporal cards, evidence & three-bee curation | [`PROTOCOL.md`](https://github.com/zanex-dev/reiji-maigo/blob/main/PROTOCOL.md) |
| [`zanex-dev/rasen-fuukin`](https://github.com/zanex-dev/rasen-fuukin) | `0.7.0` | Prospective intentions, read-only staging sandbox, VoI whisper gate | [`PROTOCOL.md`](https://github.com/zanex-dev/rasen-fuukin/blob/main/PROTOCOL.md) |
| [`zanex-dev/jizaihou`](https://github.com/zanex-dev/jizaihou) | `0.9.0` | Guarded 4-tier execution waterfall, JRP/1.1 slots & 0-token signals | [`PROTOCOL.md`](https://github.com/zanex-dev/jizaihou/blob/main/PROTOCOL.md) |
| **Optional Perimeter** | — | [`acerola-orion`](https://github.com/zanex-dev/acerola-orion) (`2.5.0`, read-only telemetry & ops UI), [`agent-blindfold`](https://github.com/zanex-dev/agent-blindfold) (`1.2.0`, inbound `PreToolUse` media firewall), [`kiss-shot`](https://github.com/zanex-dev/kiss-shot) (`1.3.0`, outbound `AES-256-GCM` GPU offload) | Zero hard import (see [`JP-10`](JOINT_PROTOCOL.md#jp-10-optional-ecosystem-perimeter-v1-non-goals-v2-extension-slot-and-conformance)) |

---

## Two Ownership Modes (Choose One Per Data Home)

- **Mode A — External MCP Client (`configs/`)**
  - [`configs/mcp_client_readonly.json`](configs/mcp_client_readonly.json): read-only observation profile (`reiji --read-only` + `jizai --read-only`).
  - [`configs/mcp_client_full.json`](configs/mcp_client_full.json): all four kernels over isolated stdio subprocesses.
  - [`configs/shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json): mount Reiji/Rasen/Jizai into `<SHINOBU_HOME>/mcp_servers.json` without self-recursion.
- **Mode B — Single-Process Assembly & Headless Daemon (`shinobu-suite`)**
  - Explicit in-process wiring via [`quad_fusion.py`](quad_fusion.py) (`open_quad_fusion`) and thin daemon wrapper via [`shinobu_suite/`](shinobu_suite/).
  - Enforces loopback-only binding (`127.0.0.1`), exclusive `<home>/runtime/pid.lock` single-writer lock, read-only `GET /api/suite/pulse`, and graceful request draining before shutdown.

---

<a id="quick-start"></a>

## Quick Start (Mode B)

```powershell
# 1. Editable install (pure stdlib, no external deps) & initialize local home
.\scripts\install.ps1

# 2. Run health & clean-room diagnostics
python -B -m shinobu_suite doctor --home .\.suite-home --json

# 3. Daily app launch (auto-starts/reuses the daemon and serves the new 4-theme frontend/ by default)
python -B -m shinobu_suite app --home .\.suite-home

# 4. Inspect status or stop gracefully
python -B -m shinobu_suite status --home .\.suite-home --json
python -B -m shinobu_suite stop --home .\.suite-home --json
```

- **Which one to launch for daily use**: Use `shinobu_suite app`, double-click `scripts/Mystes.cmd` on Windows (`scripts/Stop-Mystes.cmd` to stop; `.\scripts\app.ps1 -CreateShortcut` for Desktop shortcuts), or run `./scripts/app.sh` on macOS/Linux (`--stop` to stop) — this opens the **bundled new 4-theme companion frontend (`frontend/`)** by default. Closing the window leaves the daemon running; use the stop entry to shut down.
- **All launch paths use the same frontend**: `app`, headless `start`, and the scripts serve `frontend/` by default. Use `--frontend-dir <DIR>` to override it, `--browser` for a normal tab, or `--no-open` to start without opening a window.

On Windows, `install.ps1` installs and initializes; specifying `-Port` or `-FrontendDir` also launches `app.ps1` (`-Foreground` selects `start.ps1 -Foreground`). On macOS/Linux, run `./scripts/install.sh`, then `./scripts/app.sh`, or `./scripts/install.sh --start --port 0`. Both platforms require Python 3.15+ and pip, prefer repository/activated virtual environments, and install with `--no-deps --no-build-isolation`. Installed wheels discover sibling checkouts from the working directory or `MYSTES_WORKSPACE` (their parent directory); `doctor` reports missing cores without crashing.

### Pluggable External Frontend Slot (`JP-9`)

Mystes directly reuses `shinobu-core`'s native `shinobu_core.ui.frontend_slot` and `DaemonServer`: one compatible companion frontend works with standalone Shinobu and the four-kernel suite. The upstream [Frontend Harness Protocol](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md) and [30-second guide](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE.md) define the shared mechanism. Selection order at startup:

1. `--frontend-dir <DIR>`
2. `SHINOBU_FRONTEND_DIR` environment variable
3. Bundled [`frontend/manifest.json`](frontend/manifest.json) (`"active": true` by default)
4. Automatic fallback to Shinobu's built-in console (`render_console_html()`) for inactive, missing, damaged, or unsafe configuration

`/ui` always opens the built-in emergency console. Static traversal rejection (`403`), Windows-safe MIME, `HEAD`, and single-range `206` / `416` come directly from the core. The suite's frontend delta is the bundled [`frontend/manifest.json`](frontend/manifest.json) entry and Bearer-authenticated, zero-write `GET /api/suite/pulse`; compatible frontends hide that optional view on standalone `404`. See [`JOINT_PROTOCOL.md` — JP-9](JOINT_PROTOCOL.md#jp-9-external-frontend-slot-protocol) for the suite contract.

#### Bundled Companion Frontend Presets (1440×900)

| `moss-tactical` (Dark Tactical) | `endfield-paper` (Warm Paper) |
| :---: | :---: |
| ![Mystes Frontend — moss-tactical](assets/screenshots/preset-moss-tactical_v1.png) | ![Mystes Frontend — endfield-paper](assets/screenshots/preset-endfield-paper_v1.png) |
| **`monet-linen` (`origami`)** | **`phantom-crimson` (`slash`)** |
| ![Mystes Frontend — monet-linen](assets/screenshots/preset-monet-linen_v1.png) | ![Mystes Frontend — phantom-crimson](assets/screenshots/preset-phantom-crimson_v1.png) |

---

## Positioning & Gen-1 Candid Scope

- **What Mystes Is**: Not a monolithic agent framework or a reskinned chat wrapper. Treat a raw LLM as a stateless, amnesic, power-hungry CPU; Mystes and its four microkernels supply the **Local-First, Cache-Locked Agent Microkernel Suite & Control Plane** around it using pure Python 3.15+ stdlib — companion frontends are strictly swappable shells over `JP-9`.
- **Technical Gen-1 Boundary (`JP-10.3`)**: As noted in plain terms above, interleaved turns and tool logs from **multi-window parallel execution inside the same workspace** generate heavy upstream noise that Gen-1 kernels cannot eliminate at the source. Rather than bloating the existing microkernels, upstream denoising is formally reserved under [`JP-10`](JOINT_PROTOCOL.md#jp-10-optional-ecosystem-perimeter-v1-non-goals-v2-extension-slot-and-conformance) (`JP-10.3`) as an independent **V2 `Filter / Denoiser`** slot.

---

## Conformance Verification

Any compliant assembly, fork, or replacement frontend must pass these three offline checks from the repository root:

```powershell
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest tests/test_suite.py -v
python -B -m shinobu_suite doctor --home <initialized-home> --json
```

---

## Dual-License Separation

Following the same **open specification, protected runtime** principle as [`jizaihou/docs/JRP_SPEC.md`](https://github.com/zanex-dev/jizaihou/blob/main/docs/JRP_SPEC.md):

| Scope | Files | License |
| :--- | :--- | :--- |
| **Joint Protocol Specification & Templates** | `JOINT_PROTOCOL.md`, `JOINT_PROTOCOL_ZH.md`, `configs/*.json`, `frontend/manifest.json` schema | **[MIT](https://spdx.org/licenses/MIT.html)** — retain the copyright and permission notice when copying or redistributing the specification, templates, or substantial portions thereof. Copyright (c) 2026 zanex-dev. |
| **All Other Repository Files** | `shinobu_suite/`, `quad_fusion.py`, `smoke_quad_fusion.py`, `suite_build.py`, `scripts/`, `tests/`, `frontend/` implementations except `manifest.json`, and all other files | **`PolyForm-Noncommercial-1.0.0`** ([`LICENSE`](LICENSE)) — noncommercial use is permitted under its Permitted Purpose; uses outside its Permitted Purpose require prior written authorization. |

> **Upstream Kernel Notice**: This repository declares `dependencies = []`. Each assembled microkernel (`shinobu-core`, `reiji-maigo`, `rasen-fuukin`, `jizaihou`, and optional perimeter repos) remains governed by its own repository's `PolyForm-Noncommercial-1.0.0` license.

> **Contributions**: Issues and discussions are welcome; without a prior written contributor license agreement granting `zanex-dev` commercial dual-licensing rights, external code pull requests are not merged and external copyrightable patches or contributions submitted via Issues, Discussions, or other channels are not incorporated (factual feedback may be independently re-implemented).
