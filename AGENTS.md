# AGENTS.md — AI Agent Turnkey Setup & Integration Playbook (`zanex-dev/mystes`)

> **Audience**: Autonomous coding agents (Codex, Claude Code, Antigravity, Cursor, etc.) asked to install, configure, verify, or attach a custom frontend to **Mystes** (`shinobu-suite`).
> **Human guide**: See [`JOINT_GUIDE.md`](JOINT_GUIDE.md) / [`JOINT_GUIDE_ZH.md`](JOINT_GUIDE_ZH.md).
> **Authoritative wire spec**: See [`JOINT_PROTOCOL.md`](JOINT_PROTOCOL.md) / [`JOINT_PROTOCOL_ZH.md`](JOINT_PROTOCOL_ZH.md).

---

## 1. Non-Negotiable Redlines (Read First)

1. **Zero Third-Party Dependencies**: Always install with `--no-deps --no-build-isolation`. Never install external PyPI packages into Mystes or the four microkernels.
2. **Never Edit Upstream Microkernels**: Do not modify source code inside `shinobu` (`shinobu_core`), `reiji-maigo`, `rasen-fuukin`, or `jizaihou` to make assembly work.
3. **Strict Mode A / Mode B Data Isolation**: Never point Mode A (`configs/*.json` stdio MCP servers) and Mode B (`shinobu-suite` daemon) at the same SQLite data directory.
4. **No Self-Referential MCP Loop**: Never add `shinobu mcp-serve` into `<SHINOBU_HOME>/mcp_servers.json` (see `configs/shinobu_inbound_mcp.json`).
5. **Loopback Only & Clean Working Tree**: Bind Mode B strictly to `127.0.0.1` / `localhost` / `::1`. Never commit `.suite-home/`, tokens, SQLite files, or test scratch dirs into git.
6. **Zero Optional Perimeter Coupling**: Do not auto-install or import optional perimeter repos (see `JOINT_PROTOCOL.md` JP-10) unless the user explicitly asks, and never write perimeter package names into Mystes source/config files.

---

## 2. Pre-Flight Intake (Ask At Most 2 Questions If Unspecified)

Before mutating the user's machine, confirm only what the user has not already stated:
1. **Target Mode**:
   - **Mode B (default)**: Local single-writer daemon (`shinobu-suite`) + optional custom frontend slot (`JP-9`).
   - **Mode A**: MCP JSON config for an external MCP host (`readonly`, `full`, or `shinobu_inbound`).
   - **Verify Only**: Run offline smoke + unit tests + temporary-directory `doctor` without leaving a running daemon.
2. **Paths**: Parent workspace directory for the 5 repositories and the desired `--home` data directory (default for Mode B: repo-local `.suite-home`).

---

## 3. Precondition & Sibling Discovery Check

Run these checks first:

```bash
python --version   # Must be >= 3.15
```

Check whether all 4 microkernels are already importable or present as sibling checkouts beside this repository (`mystes/`):

| Kernel Package | GitHub Repo | Accepted Sibling Folder Names |
| :--- | :--- | :--- |
| `shinobu_core` | `https://github.com/zanex-dev/shinobu` | `shinobu/` or `shinobu-public/` |
| `reiji_maigo` | `https://github.com/zanex-dev/reiji-maigo` | `reiji-maigo/` |
| `rasen_fuukin` | `https://github.com/zanex-dev/rasen-fuukin` | `rasen-fuukin/` |
| `jizaihou` | `https://github.com/zanex-dev/jizaihou` | `jizaihou/` |

Clone **only** the missing sibling repositories into the parent directory of `mystes/`:

```bash
# Run in the parent directory of mystes/ (skip any repo already present or installed)
git clone https://github.com/zanex-dev/shinobu
git clone https://github.com/zanex-dev/reiji-maigo
git clone https://github.com/zanex-dev/rasen-fuukin
git clone https://github.com/zanex-dev/jizaihou
```

---

## 4. Deterministic Execution Playbook

### Branch B — Mode B Local Daemon (Default)

1. **Install Mystes (editable, stdlib-only)**:
   - Windows PowerShell (from repo root):
     ```powershell
     .\scripts\install.ps1 -SuiteHome "<SUITE_HOME>"
     ```
   - macOS / Linux / manual (from repo root):
     ```bash
     ./scripts/install.sh --home "<SUITE_HOME>"
     ```
2. **Run Diagnostics**:
   ```bash
   python -B -m shinobu_suite doctor --home "<SUITE_HOME>" --json
   ```
   Assert: `ok == true`, `pollution == []`, `single_writer.ok == true`, and all 4 entries in `cores` have `importable == true`.
3. **Launch App (Daily Default) or Headless Daemon (Dev/Test Only)** (only if user requested a live instance):
   - **Daily user launch (recommended — serves the new bundled `frontend/` by default)**:
     ```bash
     python -B -m shinobu_suite app --home "<SUITE_HOME>"
     ```
     Windows: double-click `scripts/Mystes.cmd` / `scripts/Stop-Mystes.cmd`, or run `.\scripts\app.ps1 -CreateShortcut` for Desktop shortcuts. macOS/Linux: `./scripts/app.sh` / `./scripts/app.sh --stop`.
     Override frontend with `--frontend-dir` or `SHINOBU_FRONTEND_DIR`; `--no-open` skips the browser window. Closing an app window leaves the daemon running; use `stop` for graceful shutdown. App output never exposes the token.
   - **Headless daemon (development/automation)**:
     ```bash
     python -B -m shinobu_suite start --home "<SUITE_HOME>" --port 18790 --json
     ```
     `app`, `start`, and all scripts serve bundled `frontend/` by default (`"active": true`); use `--frontend-dir "<FRONTEND_DIR>"` to override it.
     Assert: JSON returns `state == "running"` and `pid_alive == true`.
   Runtime credentials file (do not echo secret token into public logs): `<SUITE_HOME>/shinobu/runtime/endpoint.json`.

Both installers require Python 3.15+ and pip and prefer repo-local then activated virtual environments. Windows `install.ps1 -Port` / `-FrontendDir` launches `app.ps1`; only `-Foreground` selects `start.ps1 -Foreground`. macOS/Linux `install.sh --start` launches `app.sh`. Shortcuts created by `app.ps1 -CreateShortcut` target the CMD entries with visible errors. For installed wheels, discovery also checks cwd, its parent, and `MYSTES_WORKSPACE`; `doctor` reports missing cores and scans pollution only in a confirmed source checkout. Use an isolated temporary home and `--port 0` for verification of an occupied workspace.

### Branch A — Mode A External MCP Client

1. **Install the 4 kernel CLIs** (from parent workspace directory so `shinobu`, `reiji`, `rasen`, `jizai` exist on `PATH`):
   ```bash
   python -B -m pip install --no-deps --no-build-isolation -e ./shinobu -e ./reiji-maigo -e ./rasen-fuukin -e ./jizaihou
   ```
   (Use `./shinobu-public` if that is the local folder name.)
2. **Select exactly one template from `configs/`**:
   - Read-only observation: `configs/mcp_client_readonly.json` (`reiji --read-only`, `jizai --read-only`).
   - Full 4-kernel MCP host: `configs/mcp_client_full.json` (preserves `SHINOBU_DISABLE_PLUGINS=1` and `REIJI_MAIGO_HOME` on `rasen-fuukin`; remind user `shinobu serve --home <SHINOBU_HOME>` must run for `shinobu mcp-serve`).
   - Shinobu inbound bridge: `configs/shinobu_inbound_mcp.json` copied to `<SHINOBU_HOME>/mcp_servers.json`.
3. **Replace placeholders**: Replace `<SHINOBU_HOME>`, `<REIJI_MAIGO_HOME>`, `<RASEN_FUUKIN_HOME>`, `<JIZAIHOU_HOME>` with dedicated isolated absolute paths that do not overlap any Mode B `<SUITE_HOME>`.

### Branch F — Custom External Frontend Slot (`JP-9`)

When building or wiring a custom UI into Mystes:
1. Read upstream Shinobu's **[FRONTEND_PROTOCOL.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md)** first (also available in a sibling checkout as `shinobu/FRONTEND_PROTOCOL.md` or `shinobu-public/FRONTEND_PROTOCOL.md`). It is authoritative for the complete HTTP/SSE contract, Bearer authentication, immediate `#token=` cleanup into `sessionStorage`, two-channel `/chat` + `/events` cancellation via `/api/chat/cancel`, duck-typed numeric/ISO `Event.ts` parsing (`LT-1`), the 5×5 companion state machine, and `/api/avatar`, `/api/tts`, `/api/compat`, `/v1/*`, `/api/bubble` companion ports. Read `JOINT_PROTOCOL.md` JP-9 for the suite delta; do not create a parallel frontend protocol.
2. Keep all static assets inside `<FRONTEND_DIR>` (no escaping symlinks or `..` traversal; unsafe/missing files return `403`). The suite directly reuses `shinobu_core.ui.frontend_slot` and `DaemonServer`; do not add static-serving code or monkey-patch the handler. Ensure a safe root `index.html` exists. Selection is `--frontend-dir` > `SHINOBU_FRONTEND_DIR` > bundled `frontend/manifest.json` > built-in console; restart after changing sources. Only the manifest source requires literal `"active": true`; argument/environment sources need no manifest. A missing/invalid manifest safely falls back to built-in. Optional descriptive fields may be included:
   ```json
   { "schema_version": 1, "active": true, "entry": "index.html", "title": "<UI Title>" }
   ```
3. Never shadow reserved backend routes: `/api/*`, `/v1/*`, `/v1`, `/health`, `/state`, `/events`, `/chat`, `/sleep`, `/mcp`, `/ui`. `/ui` permanently serves the built-in emergency console, even when an external frontend is active.
4. Read four-kernel health via `GET /api/suite/pulse` with `Authorization: Bearer <token>` from `<SUITE_HOME>/shinobu/runtime/endpoint.json` (`chat_lock` serialized, read-only, zero writes). A compatible frontend must gracefully hide the aggregate view and continue in standalone core mode on authenticated `404`; stop polling a missing route. `401` requires refreshed credentials. Silently degrade optional `/api/tts` and `/api/intel` on `503`, keeping text chat usable.
5. Never inject frontend vector memory or rewrite frozen L0. Keep the companion stage focused on conversation and presentation; never pile edge state-machine monitoring panels onto it. `HEAD` and single-range `Range` (`206`, unsatisfiable `416`) are native capabilities. Prefer browser-local `IndexedDB + ObjectURL` for large dynamic video wallpapers; revoke replaced ObjectURLs.
6. Verify selection via `doctor --home "<SUITE_HOME>" --frontend-dir "<FRONTEND_DIR>" --json` (`frontend.mode == "external"`), then run the mandatory gates below. Check `/ui`, reserved routes, `HEAD`, ranges, and standalone degradation when changing frontend behavior.

---

## 5. Mandatory Verification Gate (Before Reporting Completion)

Run all 3 checks from the repository root with zero skipped steps:

```bash
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest discover -s tests -v
python -B -W error::ResourceWarning -m shinobu_suite doctor --home "<SUITE_HOME>" --json
```

Pass criteria (do **not** claim completion if any check fails):
- `smoke_quad_fusion.py` prints `ALL 6 QUAD-FUSION SMOKE CASES PASSED` (exit 0).
- `tests/test_suite.py` passes all tests with `OK` and 0 `ResourceWarning` (exit 0).
- `doctor --json` returns `"ok": true` and `"pollution": []` (exit 0).

*(In Verify-Only mode, initialize `<SUITE_HOME>` in an isolated temporary directory inside the authorized workspace and delete it afterward.)*

---

## 6. Deterministic Error Recovery Table

| Error Signature | Root Cause | Exact Fix |
| :--- | :--- | :--- |
| `cores.<name>.importable == false` | Sibling repo missing or Python env mismatch | Clone missing repo beside `mystes/` or install with `--no-deps --no-build-isolation -e`, using Python `>=3.15` |
| `single-writer PID lock already exists` | Active daemon or stale `runtime/pid.lock` | Run `python -B -m shinobu_suite stop --home "<SUITE_HOME>" --json` to stop/reap lock, then retry |
| `database is locked` | Concurrent Mode A & Mode B writers on one home | Separate Mode A and Mode B into disjoint data homes |
| `frontend.mode == "builtin"` despite `--frontend-dir` | Missing or unsafe `index.html` in the selected directory | Read `frontend.reason` from `doctor --json` and fix the entry path; argument/environment sources ignore manifest activation |
| `pollution != []` | Non-exempt repo file contains forbidden host path or perimeter taint | Remove or clean the listed relative path(s), then re-run `doctor` |

---

## 7. Concise User Handoff Format

Once all checks pass, report back to the user in at most 5 concise bullets:
- **Mode & Status**: Mode A / Mode B / Verify-Only + verification summary (`smoke 6/6`, `unittest OK`, `doctor ok: true`).
- **Paths**: Data home path (and MCP config or `--frontend-dir` path if applicable).
- **Live Endpoint** (Mode B only): Loopback URL (`http://127.0.0.1:<port>`) + token file location (never paste raw token into shared transcripts).
- **Next Command**: Single copy-paste command to start, stop, or inspect status.
