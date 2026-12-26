# Mystes

**English** · [简体中文](README_ZH.md) · **[📖 Original README](https://github.com/zanex-dev/mystes/blob/4c7f757a4e598ee2314940e09a37a0255e05fa0a/README.md)** · [Try it offline](#quick-start) · [Setup guide](JOINT_GUIDE.md) · [Use your own assistant](#mcp) · [Joint protocol](JOINT_PROTOCOL.md) · [Changelog](CHANGELOG.md) · [License](LICENSE)

**“Give me a heads-up if my health drops below 50.”**

Suppose your character has 42 health left. How can your assistant tell whether it actually read that number or just lost its connection to the game?

Mystes brings chat, memory, reminders and tools for checking apps together on your computer. You can try both situations below without installing a game.

- **To see how the tools work together**, follow the example below. You'll need Mystes and four companion projects.
- **To chat with your own model, take notes or set a timer**, start with [Shinobu](https://github.com/zanex-dev/shinobu). The Mystes launcher uses a demo engine that echoes messages.
- **If you already use an MCP client such as Codex**, [choose a configuration](#mcp) and keep your current chat interface and model.

<p align="center">
  <a href="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml"><img src="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Python-%3E%3D3.15%20Stdlib-3776AB" alt="Python >=3.15 Stdlib" />
  <img src="https://img.shields.io/badge/Core%20Deps-0-059669" alt="0 Dependencies" />
  <img src="https://img.shields.io/badge/Code-PolyForm%20NC%201.0-e11d48" alt="Code: PolyForm NC 1.0" />
  <img src="https://img.shields.io/badge/Spec%20%26%20Templates-MIT-2563eb" alt="Spec & Templates: MIT" />
</p>

<a id="quick-start"></a>

## Run the offline demo without an account

Use **Python 3.15 or later** and **Git**. Open a terminal in an empty folder. Keep the five repositories side by side, skipping any you've already downloaded. You can run the demo from source without installing Python packages or a database server.

```bash
git clone https://github.com/zanex-dev/mystes.git
git clone https://github.com/zanex-dev/shinobu.git
git clone https://github.com/zanex-dev/reiji-maigo.git
git clone https://github.com/zanex-dev/rasen-fuukin.git
git clone https://github.com/zanex-dev/jizaihou.git
cd mystes
python -B smoke_quad_fusion.py
```

Look for **`ALL 6 QUAD-FUSION SMOKE CASES PASSED`** on the last line. [Case 4](smoke_quad_fusion.py#L146-L208) simulates a game on your computer and checks that the assistant actually read `42` before accepting the health alert. The script cleans up its temporary data when it finishes.

## Open the local app (Mode B)

Run this command from the same `mystes` folder. On Windows you can also double-click `scripts/Mystes.cmd`.

```bash
python -B -m shinobu_suite app --home .suite-home --port 0
```

On the first launch, this command creates `.suite-home` for your data, picks an available local port and opens a window. The included interface is in Chinese. On the left, open **四核脉搏与工坊** (Workshop), then **四核/审批** (Status and approvals) to see how **SHINOBU, REIJI, RASEN and JIZAI** are doing.

**Closing the window leaves the service running.** Running `app` again reconnects to it. The first command below checks its status, and the second stops it. Windows users can also double-click `scripts/Stop-Mystes.cmd` to stop the service.

```bash
python -B -m shinobu_suite status --home .suite-home --json
python -B -m shinobu_suite stop --home .suite-home
```

**Seeing `[mock]` in every reply?** That's expected with the current `app` and `start` commands. To use all four components with a real model, developers can pass an engine to [`open_quad_fusion(..., engine=...)`](quad_fusion.py) in Python. The launcher has no `--engine` option. Your integration determines what data an external provider receives.

<details>
<summary>Four included themes and other launch options</summary>

| `moss-tactical` (Dark Tactical) | `endfield-paper` (Warm Paper) |
| :---: | :---: |
| ![Mystes Frontend — moss-tactical](assets/screenshots/preset-moss-tactical_v1.png) | ![Mystes Frontend — endfield-paper](assets/screenshots/preset-endfield-paper_v1.png) |
| **`monet-linen` (`origami`)** | **`phantom-crimson` (`slash`)** |
| ![Mystes Frontend — monet-linen](assets/screenshots/preset-monet-linen_v1.png) | ![Mystes Frontend — phantom-crimson](assets/screenshots/preset-phantom-crimson_v1.png) |

- Add `--browser` to `app` to open a browser tab, or `--no-open` to run in the background. Use `start` for scripts. Stop the current service before switching interfaces.
- On macOS/Linux, use `./scripts/app.sh` and `./scripts/app.sh --stop`. To install the command-line entry point, run `.\scripts\install.ps1` on Windows or `./scripts/install.sh` on macOS/Linux. These optional installers require pip. [Setup guide](JOINT_GUIDE.md)
- If you see `Missing core modules`, check the four folder names and their locations, or point `MYSTES_WORKSPACE` at their parent folder. You can also install the four projects separately in the same Python environment.

</details>

<a id="mcp"></a>

## Connect an existing AI client (Mode A)

MCP lets an assistant call external tools. Install the command-line tools you plan to use following [section 4 of the guide](JOINT_GUIDE.md). Pick one template and replace the placeholders in angle brackets with separate absolute paths. **Use different data directories for Mode A and Mode B** so that two processes can't write to the same database.

| Goal | Configuration | What to check |
| --- | --- | --- |
| Try read-only queries | [Read-only template](configs/mcp_client_readonly.json) | Connects only Reiji-Maigo and Jizaihou, each with `--read-only`. Jizaihou may still save a local audit log. |
| Give an existing client all four tools | [Full template](configs/mcp_client_full.json) | First run `shinobu --home "<SHINOBU_HOME>" serve` in a separate terminal, using the same directory as the template. |
| Let standalone Shinobu use the other three tools | [Shinobu template](configs/shinobu_inbound_mcp.json) | Place it at `<SHINOBU_HOME>/mcp_servers.json`. Keep only the other three tools in the file to avoid calling Shinobu from itself. |

## What each project does

| Project | Protocol baseline | Role in the suite | Reference |
| --- | --- | --- | --- |
| [Shinobu](https://github.com/zanex-dev/shinobu) | `1.6.0` | Handles messages, sessions and the web interface. | [Protocol](https://github.com/zanex-dev/shinobu/blob/main/PROTOCOL.md) |
| [Reiji-Maigo](https://github.com/zanex-dev/reiji-maigo) | `0.4.0` | Keeps project decisions and the evidence behind them. | [Protocol](https://github.com/zanex-dev/reiji-maigo/blob/main/PROTOCOL.md) |
| [Rasen-Fuukin](https://github.com/zanex-dev/rasen-fuukin) | `0.7.0` | Tracks conditions and decides when to surface a reminder. | [Protocol](https://github.com/zanex-dev/rasen-fuukin/blob/main/PROTOCOL.md) |
| [Jizaihou](https://github.com/zanex-dev/jizaihou) | `0.9.0` | Reads connected applications and performs authorized actions. | [Protocol](https://github.com/zanex-dev/jizaihou/blob/main/PROTOCOL.md) |

Mystes (`shinobu-suite`) is an experimental release for one person working through tasks over time. When multiple windows run tasks in the same workspace, their logs and intermediate steps can still get mixed together. [JP-10](JOINT_PROTOCOL.md#jp-10-optional-ecosystem-perimeter-v1-non-goals-v2-extension-slot-and-conformance) describes the proposed filtering layer.

<details>
<summary>Developer notes, custom interfaces and optional projects</summary>

- **Runtime.** [`quad_fusion.py`](quad_fusion.py) runs the components in one process with separate data stores. The [service](shinobu_suite/) listens on `127.0.0.1` and uses `<home>/runtime/pid.lock` to prevent a second writer. See the [joint protocol](JOINT_PROTOCOL.md) for data directories and shutdown order.
- **Interfaces.** At startup, Mystes checks `--frontend-dir`, `SHINOBU_FRONTEND_DIR` and the [bundled manifest](frontend/manifest.json) in order. The built-in console remains at `/ui`. Use a bearer token for the read-only `GET /api/suite/pulse` endpoint. Hide the suite panel on `404` when connected to standalone Shinobu. See the [frontend protocol](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md), [frontend guide](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE.md) and [JP-9](JOINT_PROTOCOL.md#jp-9-external-frontend-slot-protocol).
- **Optional projects.** [Usage tracking](https://github.com/zanex-dev/acerola-orion), [local media access controls](https://github.com/zanex-dev/agent-blindfold) and [remote inference](https://github.com/zanex-dev/kiss-shot) are separate integrations. [AGENTS.md](AGENTS.md) has setup and verification notes for coding assistants.

</details>

<a id="conformance-verification"></a>

## Check your installation

For a basic check, run the first two commands in `mystes`. When `doctor` prints `"ok": true`, the components can load, the data folders exist and the local checks have passed.

Use the last two commands to test changes to the integration or interface. The unit tests start each component in a separate process. Install all four in your Python environment or add their repository roots to `PYTHONPATH` before running the last command.

```bash
python -B -m shinobu_suite init --home .suite-home
python -B -m shinobu_suite doctor --home .suite-home --json
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest discover -s tests -v
```

## Dual-License Separation

Following the same **open specification, protected runtime** principle as [`jizaihou/docs/JRP_SPEC.md`](https://github.com/zanex-dev/jizaihou/blob/main/docs/JRP_SPEC.md):

| Scope | Files | License |
| :--- | :--- | :--- |
| **Joint Protocol Specification & Templates** | `JOINT_PROTOCOL.md`, `JOINT_PROTOCOL_ZH.md`, `configs/*.json`, `frontend/manifest.json` schema | **[MIT](https://spdx.org/licenses/MIT.html)** — retain the copyright and permission notice when copying or redistributing the specification, templates, or substantial portions thereof. Copyright (c) 2026 zanex-dev. |
| **All Other Repository Files** | `shinobu_suite/`, `quad_fusion.py`, `smoke_quad_fusion.py`, `suite_build.py`, `scripts/`, `tests/`, `frontend/` implementations except `manifest.json`, and all other files | **`PolyForm-Noncommercial-1.0.0`** ([`LICENSE`](LICENSE)) — noncommercial use is permitted under its Permitted Purpose; uses outside its Permitted Purpose require prior written authorization. |

> **Upstream Kernel Notice**: This repository declares `dependencies = []`. Each assembled microkernel (`shinobu-core`, `reiji-maigo`, `rasen-fuukin`, `jizaihou`, and optional perimeter repos) remains governed by its own repository's `PolyForm-Noncommercial-1.0.0` license.

> **Contributions**: Issues and discussions are welcome; without a prior written contributor license agreement granting `zanex-dev` commercial dual-licensing rights, external code pull requests are not merged and external copyrightable patches or contributions submitted via Issues, Discussions, or other channels are not incorporated (factual feedback may be independently re-implemented).
