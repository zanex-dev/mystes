# Changelog

**English** | [简体中文](./CHANGELOG_ZH.md)

All notable changes to **`mystes` (`shinobu-suite`)** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **White-Hat Duck-Typed Bridge Extension Hook (`quad_fusion.py`, `tests/test_extension_hook.py`)**:
  - Added optional `extension=None` parameter to `open_quad_fusion(...)` enabling callers to wrap `reiji_maigo`, `rasen_fuukin`, and `jizaihou` bridges via `extension.wrap_bridge(name, bridge)` before `kernel.attach_plugin(...)`.
  - If wrapping fails or returns `None`, Mystes logs the error and atomically falls back to all original bridges; `extension.close()` is invoked idempotently with exception isolation on both normal `QuadFusionSession.close()` and host-initialization failure cleanup.
  - Added 5-scenario unit test coverage in `tests/test_extension_hook.py` with zero external or perimeter dependencies.
- **Default Bundled Companion Frontend & Cross-Platform Launchers (`shinobu_suite/`, `scripts/`, `frontend/`)**:
  - Enabled the bundled 4-preset companion frontend by default across `app`, `start`, and platform launch scripts; hardened Windows/macOS/Linux launchers, virtual environment selection, and installed-wheel sibling discovery.

### Fixed & CI
- **Windows Shell Line Endings & Full CI Test Discovery (`.gitattributes`, `.github/workflows/ci.yml`)**: Enforced LF line endings for `*.sh` / `*.command` scripts on Windows checkouts and switched CI to full `unittest discover` so all test suites (including `tests/test_extension_hook.py`) run on both Linux and Windows.
- **Linux Zombie Process Handling (`shinobu_suite/process.py`)**: Treated Linux `/proc/<pid>/stat` zombie (`Z`) processes as not alive in `pid_alive(...)` to prevent stale daemon locks.

### Documentation & Metadata
- Aligned PolyForm NC 1.0 + MIT joint protocol/template license boundaries with PEP 639 package metadata, added plain-language bilingual README intros, Gen-1 noise boundaries, AI reading guides, and added live CI badges & changelog links to bilingual READMEs.

---

## [0.1.0] - 2026-12-07 — Quad-Kernel Assembly, Single-Writer Daemon & Joint Protocol (`JP-1..JP-10`)

### Added
- **Four-Kernel In-Process Assembly (`quad_fusion.py`)**: Zero-dependency assembly wiring `shinobu-core`, `reiji-maigo`, `rasen-fuukin`, and `jizaihou` without hard cross-imports or a fifth coordinator database.
- **Mode A & Mode B Control Plane (`shinobu_suite/`, `configs/`)**: Isolated stdio MCP client templates (`configs/*.json`), loopback `127.0.0.1` single-writer daemon with `pid.lock`, read-only Bearer `GET /api/suite/pulse`, and clean-room `doctor` diagnostics.
- **External Frontend Slot (`JP-9`) & Bundled 4-Preset UI (`frontend/`)**: Reuses upstream `shinobu_core.ui.frontend_slot` with four built-in themes (`moss-tactical`, `endfield-paper`, `monet-linen`, `phantom-crimson`) and `/ui` emergency fallback.
- **Authoritative Bilingual Contracts & Verification**: Published `JOINT_PROTOCOL.md` / `JOINT_PROTOCOL_ZH.md` (`JP-1..JP-10`), `JOINT_GUIDE.md` / `JOINT_GUIDE_ZH.md`, `AGENTS.md`, `smoke_quad_fusion.py`, and GitHub Actions CI.
