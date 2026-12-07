# Mystes 3-Minute Turnkey Setup Guide

<p align="center">
  <strong>English</strong> · <a href="JOINT_GUIDE_ZH.md">简体中文</a> · <a href="AGENTS.md">🤖 Let AI Install It (AGENTS.md)</a> · <a href="README.md">README</a> · <a href="JOINT_PROTOCOL.md">Protocol Spec (JP-1..10)</a>
</p>

> **Zero-Typing Shortcut**: Don't want to run commands yourself? Hand [`AGENTS.md`](AGENTS.md) (or this repository URL) to your AI coding assistant (Claude Code / Codex / Antigravity / Cursor) and say: **"Follow `AGENTS.md` to install and verify Mystes for me."**

---

## 1. What Is Inside the Box (Plain English)

**Mystes** (Python distribution `shinobu-suite`) is not a fifth framework—it is a **zero-dependency assembly vessel** that snaps four focused Python 3.15+ microkernels together:

| Kernel | Plain-English Role | Repository |
| :--- | :--- | :--- |
| **Shinobu** | Host brain, conversation loop & local web server | [`zanex-dev/shinobu`](https://github.com/zanex-dev/shinobu) |
| **Reiji-Maigo** | Long-term working memory & bitemporal cards | [`zanex-dev/reiji-maigo`](https://github.com/zanex-dev/reiji-maigo) |
| **Rasen-Fuukin** | Prospective reminders, whispers & read-only staging | [`zanex-dev/rasen-fuukin`](https://github.com/zanex-dev/rasen-fuukin) |
| **Jizaihou** | Guarded desktop actuation & universal software bridge | [`zanex-dev/jizaihou`](https://github.com/zanex-dev/jizaihou) |

---

## 2. Pick One Path

| What You Want | Pick This Mode | Why |
| :--- | :---: | :--- |
| Run a **local companion daemon** or plug in your own **custom web UI** | **Mode B (Local Daemon)** | One command starts all four kernels in a single process—easiest for most users |
| Expose the four kernels as **MCP tools** inside **Claude Code / Cursor / Antigravity** | **Mode A (MCP Toolbox)** | Copy a ready-made JSON config into your MCP client; each kernel runs isolated |

> **Two Rules That Prevent 99% of Headaches**:
> 1. **Never point Mode A and Mode B at the same data directory**—each data home belongs to one mode only.
> 2. When wiring Shinobu to call the other three kernels via [`configs/shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json), **never add `shinobu` itself** (prevents infinite self-call loops).

---

## 3. 3-Step Setup: Local Daemon & Custom UI (Mode B, Recommended)

### Check Python First
Make sure you have **Python `3.15` or newer**:

```powershell
python --version
```

### Step 1: Clone All 5 Repos Into One Folder
When the four microkernels sit right beside `mystes`, Mystes discovers them automatically with **zero third-party installs**:

```powershell
mkdir mystes-workspace
cd mystes-workspace

git clone https://github.com/zanex-dev/shinobu
git clone https://github.com/zanex-dev/reiji-maigo
git clone https://github.com/zanex-dev/rasen-fuukin
git clone https://github.com/zanex-dev/jizaihou
git clone https://github.com/zanex-dev/mystes
```

Your workspace layout (local dev checkouts named `shinobu-public/` are also auto-detected):

```text
mystes-workspace/
├── shinobu/        # or shinobu-public/
├── reiji-maigo/
├── rasen-fuukin/
├── jizaihou/
└── mystes/         # ← run the commands below here
```

### Step 2: Zero-Dependency Install & Initialize Data Home

**Windows (PowerShell one-liner):**

```powershell
cd mystes
.\scripts\install.ps1
```

**macOS / Linux (2 commands):**

```bash
cd mystes
python3 -B -m pip install --no-deps --no-build-isolation -e .
python3 -B -m shinobu_suite init --home ./.suite-home
```

> Note: `install.ps1` initializes `.suite-home/` inside the repo (already ignored by `.gitignore`) without touching any upstream kernel files.

### Step 3: Check Health → Start → Stop

```powershell
# 1. Health check: "ok": true and all four cores "importable": true means you are ready
python -B -m shinobu_suite doctor --home ./.suite-home --json

# 2. Start the loopback-only daemon (bound strictly to 127.0.0.1)
python -B -m shinobu_suite start --home ./.suite-home --port 18790 --json

# 3. Check live status or stop gracefully
python -B -m shinobu_suite status --home ./.suite-home --json
python -B -m shinobu_suite stop --home ./.suite-home --json
```

Once started, open `http://127.0.0.1:18790` in your browser. The local Bearer token for API calls is stored in `.suite-home/shinobu/runtime/endpoint.json` (keep it local).

---

## 4. 3-Step Setup: MCP Toolbox Mode (Mode A)

If you want Claude Code, Cursor, or Antigravity to call the kernels directly as MCP servers:

### Step 1: Install the Four Kernel CLIs (Zero External Deps)
From `mystes-workspace/`:

```powershell
python -B -m pip install --no-deps --no-build-isolation -e ./shinobu -e ./reiji-maigo -e ./rasen-fuukin -e ./jizaihou
```

This adds the `shinobu`, `reiji`, `rasen`, and `jizai` commands to your `PATH`.

### Step 2: Choose a Ready-Made JSON Profile

| Template | Best For | What It Mounts |
| :--- | :--- | :--- |
| [`configs/mcp_client_readonly.json`](configs/mcp_client_readonly.json) | Safe first look / read-only | `reiji --read-only` + `jizai --read-only` |
| [`configs/mcp_client_full.json`](configs/mcp_client_full.json) | Full four-kernel power | All 4 kernels (`SHINOBU_DISABLE_PLUGINS=1` avoids duplicate plugins) |
| [`configs/shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json) | Shinobu calling the other 3 | Copy to `<SHINOBU_HOME>/mcp_servers.json` (`shinobu` excluded) |

### Step 3: Fill In Your Directories & Restart Your Client
Replace `<SHINOBU_HOME>`, `<REIJI_MAIGO_HOME>`, `<RASEN_FUUKIN_HOME>`, and `<JIZAIHOU_HOME>` with **dedicated folders** (never share a folder with a running Mode B `.suite-home`), paste into your MCP client config, and restart.

> **Tip**: With `mcp_client_full.json`, run `shinobu serve --home <SHINOBU_HOME>` before calling `shinobu mcp-serve`.

---

## 5. 30-Second Custom Frontend Slot (`JP-9`)

Standalone **Shinobu** and four-kernel **Mystes** now share the same native shell mechanism: one compatible frontend folder works with both, without editing kernel code. Use the folder directly containing `index.html` (often called `dist`); let the daemon serve it instead of double-clicking the file. Choose one of three zero-code switches:

1. **Try a folder for this launch** with `--frontend-dir` (no manifest needed):

```powershell
python -B -m shinobu_suite start --home ./.suite-home --port 18790 --frontend-dir /path/to/my-frontend --json
```

2. **Use a folder for this terminal** with the environment variable (no manifest needed):

```powershell
$env:SHINOBU_FRONTEND_DIR = '/path/to/my-frontend'
python -B -m shinobu_suite start --home ./.suite-home --port 18790 --json
```

3. **Keep a saved shell**: put the ready-to-use files in this repository's `frontend/` directory, set `"active": true` in [`frontend/manifest.json`](frontend/manifest.json), and start normally. Set it back to `false` to disable the saved shell. Standalone Shinobu uses `<SHINOBU_HOME>/frontend/manifest.json` for its saved folder; the flag and environment variable work on both hosts.

Priority is **flag > environment > saved manifest > built-in**. Stop the existing daemon with `python -B -m shinobu_suite stop --home ./.suite-home --json`, then restart to change the selected folder. A missing/unsafe entry or missing/damaged/inactive saved manifest safely falls back to the built-in page. At any time visit **[http://127.0.0.1:18790/ui](http://127.0.0.1:18790/ui)** for the built-in emergency console (use your actual port if different).

Copy this request to any AI coding assistant, replacing the bracketed wishes:

> Read upstream Shinobu's FRONTEND_PROTOCOL.md and Mystes JOINT_PROTOCOL.md JP-9, then build or modify a separate frontend folder for [my desired look]; preserve authentication, token cleanup, SSE and two-channel cancellation, gracefully handle standalone pulse 404 and optional service 503, keep frozen L0 and backend memory intact, and verify mounting plus /ui fallback without adding monitoring panels.

Start with the upstream [30-second frontend guide](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE.md) or give the AI the full [Frontend Harness Protocol](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md). Suite-specific rules remain in [JP-9](JOINT_PROTOCOL.md#jp-9-external-frontend-slot-protocol). The optional four-kernel heartbeat is Bearer-authenticated `GET /api/suite/pulse` using the token from `.suite-home/shinobu/runtime/endpoint.json`, read-only with zero writes; a compatible frontend hides it on standalone `404`.

---

## 6. Optional Ecosystem Add-Ons (Completely Decoupled)

Mystes runs at full strength without these, and you can layer any of them independently:

| Repository | What It Adds | Boundary |
| :--- | :--- | :--- |
| [`zanex-dev/acerola-orion`](https://github.com/zanex-dev/acerola-orion) | Read-only telemetry dashboard, token ledger & process guard | Sidecar observer |
| [`zanex-dev/agent-blindfold`](https://github.com/zanex-dev/agent-blindfold) | Local media privacy firewall (Codename: Heart-Under-Blade) | Host `PreToolUse` hook |
| [`zanex-dev/kiss-shot`](https://github.com/zanex-dev/kiss-shot) | End-to-end `AES-256-GCM` encrypted cloud GPU offload | Outbound inference bridge |

---

## 7. Quick Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `doctor` reports `"importable": false` for a core | Missing sibling folder or wrong Python interpreter | Verify all 4 repos sit beside `mystes/` and run with the same Python 3.15 |
| `single-writer PID lock already exists` | Daemon is already running or left a stale lock | Run `python -B -m shinobu_suite stop --home ./.suite-home --json`, then `start` again |
| `database is locked` | Mode A MCP servers and Mode B daemon share one home | Give Mode A and Mode B separate data directories |
| Custom frontend fell back to built-in UI or returns `403` | Missing/unsafe `index.html`, escaping asset path, or inactive/invalid saved manifest | Check `frontend.reason` in `doctor --json`; keep assets inside the selected folder. Flag/environment sources need no active manifest |
| `doctor` reports non-empty `"pollution"` | Scratch files or hardcoded host paths inside repo | Remove the flagged paths and re-run `doctor`; see [`README.md`](README.md#conformance-verification) |
