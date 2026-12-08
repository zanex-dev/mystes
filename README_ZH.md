# 密斯提斯 · Mystes（`shinobu-suite`）— 四核合体套件与联合嵌合协议

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="JOINT_GUIDE_ZH.md">👤 3 分钟傻瓜指南</a> · <a href="AGENTS.md">🤖 丢给 AI 自动装 (AGENTS.md)</a> · <a href="JOINT_PROTOCOL_ZH.md">📜 联合协议 (JP-1..10)</a> · <a href="LICENSE">许可协议</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-%3E%3D3.15%20Stdlib-3776AB" alt="Python >=3.15 标准库" />
  <img src="https://img.shields.io/badge/Core%20Deps-0-059669" alt="零第三方依赖" />
  <img src="https://img.shields.io/badge/Code-PolyForm%20NC%201.0-e11d48" alt="源码：PolyForm NC 1.0" />
  <img src="https://img.shields.io/badge/Spec%20%26%20Templates-MIT-2563eb" alt="协议与模板：MIT" />
</p>

**密斯提斯（Mystes，分发包 `shinobu-suite`）** 是面向四座零依赖 Python 3.15+ 微内核的**一键合体装配容器、无头单写守护进程、外置前端插槽**与权威 **四核联合协议（`JP-1`–`JP-10`）**。四核之间零反向硬导入，不额外引入第五协调库或第三方依赖。

> **快速入口**：👤 人类新手 → [**3 分钟傻瓜装机指南（`JOINT_GUIDE_ZH.md`）**](JOINT_GUIDE_ZH.md) · 🤖 AI 助手代装 → [**AI 自动装机手册（`AGENTS.md`）**](AGENTS.md) · 📜 架构与协议 → [**四核联合协议（`JOINT_PROTOCOL_ZH.md`）**](JOINT_PROTOCOL_ZH.md)

---

## 全景拓扑

```text
                      外置前端插槽（JP-9，显式 opt-in）
             [--frontend-dir / SHINOBU_FRONTEND_DIR / manifest.json]
                                      │
                   Bearer GET /api/suite/pulse + HTTP/SSE
                                      ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │  shinobu-suite（Mode B 单进程显式装配 · pid.lock 单写守护进程）       │
  │                                                                     │
  │  宿主运行时  ──► shinobu-core（v1.6.0 · 冻结 L0 · HTTP/SSE）         │
  │                    ├── reiji-maigo （v0.4.0 · 双层工作记忆）          │
  │                    ├── rasen-fuukin（v0.7.0 · 前瞻意图与耳语）        │
  │                    └── jizaihou    （v0.9.0 · 四级受控执行与信号）    │
  └─────────────────────────────────────────────────────────────────────┘
         ▲                                                      ▲
         │ Mode A 互斥方案：stdio MCP JSON 配置                  │ 可选零导入外围（JP-10）：
         │ （configs/*.json · 禁同库双写）                        │  · acerola-orion（观测/星盘）
    任意 MCP 宿主                                                │  · agent-blindfold（向内护盾）
  (Claude / Codex / AGY)                                        │  · kiss-shot（向外加密卸载）
```

---

## 核心兼容矩阵

四座微内核可分别通过 `pip` 安装，或在开发时与本仓库同级并排检出（自动启用相邻目录查找）：

| 微内核仓库 | 基线版本 | 核心职责 | 单核权威契约 |
| :--- | :---: | :--- | :--- |
| [`zanex-dev/shinobu`](https://github.com/zanex-dev/shinobu)（`shinobu-core`） | `1.6.0` | 宿主编排、冻结 L0 前缀、尾部追加记忆、HTTP/SSE、原生前端插槽 | [`PROTOCOL_ZH.md`](https://github.com/zanex-dev/shinobu/blob/main/PROTOCOL_ZH.md) · [`FRONTEND_PROTOCOL_ZH.md`](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md) · [`FRONTEND_GUIDE_ZH.md`](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE_ZH.md) |
| [`zanex-dev/reiji-maigo`](https://github.com/zanex-dev/reiji-maigo) | `0.4.0` | 双层工作记忆、双时态卡片、无损证据与三蜂整理 | [`PROTOCOL_ZH.md`](https://github.com/zanex-dev/reiji-maigo/blob/main/PROTOCOL_ZH.md) |
| [`zanex-dev/rasen-fuukin`](https://github.com/zanex-dev/rasen-fuukin) | `0.7.0` | 前瞻意图滚筒、封绝只读沙箱、VoI 耳语门控 | [`PROTOCOL_ZH.md`](https://github.com/zanex-dev/rasen-fuukin/blob/main/PROTOCOL_ZH.md) |
| [`zanex-dev/jizaihou`](https://github.com/zanex-dev/jizaihou) | `0.9.0` | 四级受控执行瀑布流、JRP/1.1 状态槽与 0-Token 信号 | [`PROTOCOL_ZH.md`](https://github.com/zanex-dev/jizaihou/blob/main/PROTOCOL_ZH.md) |
| **可选外围生态** | — | [`acerola-orion`](https://github.com/zanex-dev/acerola-orion)（`2.5.0`，只读遥测与统一星盘）、[`agent-blindfold`](https://github.com/zanex-dev/agent-blindfold)（`1.2.0`，向内媒体物理护盾）、[`kiss-shot`](https://github.com/zanex-dev/kiss-shot)（`1.3.0`，向外云 GPU 密文卸载） | 严格零硬导入（见 [`JP-10`](JOINT_PROTOCOL_ZH.md#jp-10-可选生态外围v1-适用边界v2-扩展槽位与合规自证)） |

---

## 两种资源归属模式（同一数据目录二选一）

- **Mode A — 外部 MCP 客户端隔离挂载（`configs/`）**
  - [`configs/mcp_client_readonly.json`](configs/mcp_client_readonly.json)：只读观察配置（`reiji --read-only` + `jizai --read-only`）。
  - [`configs/mcp_client_full.json`](configs/mcp_client_full.json)：stdio 子进程四服并装模板。
  - [`configs/shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json)：将 Reiji/Rasen/Jizai 接入 `<SHINOBU_HOME>/mcp_servers.json`（防自指向套娃）。
- **Mode B — 单进程显式装配与无头守护进程（`shinobu-suite`）**
  - 通过 [`quad_fusion.py`](quad_fusion.py)（`open_quad_fusion`）在单进程显式装配四核，并由 [`shinobu_suite/`](shinobu_suite/) 提供薄层无头守护进程。
  - 强约束回环绑定（`127.0.0.1`）、`<home>/runtime/pid.lock` 单写互斥锁、零写入只读 `GET /api/suite/pulse` 及退出前请求排空。

---

## 快速上手（Mode B）

```powershell
# 1. 零依赖可编辑安装并初始化本地 suite 数据目录
.\scripts\install.ps1

# 2. 执行健康体检与洁净室扫描
python -B -m shinobu_suite doctor --home .\.suite-home --json

# 3. 启动本地回环守护进程（可通过 --frontend-dir 挂载自定义外置前端）
python -B -m shinobu_suite start --home .\.suite-home --port 18790 --json

# 4. 查询运行状态或优雅停机
python -B -m shinobu_suite status --home .\.suite-home --json
python -B -m shinobu_suite stop --home .\.suite-home --json
```

### 外置前端插槽（`JP-9`）

Mystes 直接复用 `shinobu-core` 原生 `shinobu_core.ui.frontend_slot` 与 `DaemonServer`，一套兼容伴侣前端可同时用于单装 Shinobu 和四核合体。共用机制由上游[前端 Harness 协议](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md)与[30 秒换壳指南](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE_ZH.md)定义，启动时按以下优先级选择：

1. 命令行 `--frontend-dir <DIR>`
2. 环境变量 `SHINOBU_FRONTEND_DIR`
3. 随包 [`frontend/manifest.json`](frontend/manifest.json)（需显式 `"active": true`，默认关闭）
4. 未激活、缺失、损坏或不安全时自动回退至 Shinobu 内建控制台（`render_console_html()`）

`/ui` 永久保留为内置控制台兜底；静态穿越 `403` 防护、Windows 安全 MIME、`HEAD` 与单区间 `206` / `416` 均直接继承单核实现。本仓的前端增量仅为随包 [`frontend/manifest.json`](frontend/manifest.json) 入口与 Bearer 鉴权、零写入只读 `GET /api/suite/pulse`；兼容前端在单核返回 `404` 时隐藏该可选视图。套件契约详见 [`JOINT_PROTOCOL_ZH.md` — JP-9](JOINT_PROTOCOL_ZH.md#jp-9-外置前端插槽协议)。

#### 随包参考前端四套主题预设（1440×900）

| `moss-tactical`（苍苔战术） | `endfield-paper`（终末地宣纸） |
| :---: | :---: |
| ![Mystes 外置前端 — moss-tactical](assets/screenshots/preset-moss-tactical_v1.png) | ![Mystes 外置前端 — endfield-paper](assets/screenshots/preset-endfield-paper_v1.png) |
| **`monet-linen`（莫奈亚麻 / `origami`）** | **`phantom-crimson`（怪盗绯红 / `slash`）** |
| ![Mystes 外置前端 — monet-linen](assets/screenshots/preset-monet-linen_v1.png) | ![Mystes 外置前端 — phantom-crimson](assets/screenshots/preset-phantom-crimson_v1.png) |

---

## 一键合规自证

任何基于本套件的装配改造、衍生分支或外置前端接入，在仓库根目录跑通以下 3 条离线校验即视为满足合体协议契约：

```powershell
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest tests/test_suite.py -v
python -B -m shinobu_suite doctor --home <已初始化的-home> --json
```

---

## 双许可分离声明

延续 [`jizaihou/docs/JRP_SPEC.md`](https://github.com/zanex-dev/jizaihou/blob/main/docs/JRP_SPEC.md) 的 **「规范开放、源码受控」** 双许可设计：

| 范围 | 对应文件 | 许可证 |
| :--- | :--- | :--- |
| **联合协议规范与配置/插槽模板** | `JOINT_PROTOCOL.md`、`JOINT_PROTOCOL_ZH.md`、`configs/*.json`、`frontend/manifest.json` 规范 | **[MIT](https://spdx.org/licenses/MIT.html)** — 复制或再分发本协议规范、模板及其实质部分时须保留版权与许可声明。Copyright (c) 2026 zanex-dev。 |
| **全仓其余文件** | `shinobu_suite/`、`quad_fusion.py`、`smoke_quad_fusion.py`、`suite_build.py`、`scripts/`、`tests/`、`frontend/` 中除 `manifest.json` 外的全部实现及其余文件 | **`PolyForm-Noncommercial-1.0.0`**（[`LICENSE`](LICENSE)）— 非商业用途按 Permitted Purpose 条款开放；超出 Permitted Purpose 的使用须事先取得作者书面授权。 |

> **底层微内核声明**：本仓库声明 `dependencies = []`。按需装配的各底层微内核（`shinobu-core`、`reiji-maigo`、`rasen-fuukin`、`jizaihou` 及可选外围仓）均各自受其仓库 `PolyForm-Noncommercial-1.0.0` 协议约束。

> **外部贡献**：欢迎通过 Issue 交流与反馈；在未事先签署允许 `zanex-dev` 进行商业双许可的书面贡献者授权协议前，本仓库暂不合并外部代码 PR，也不直接采纳通过 Issue、Discussion 或其他渠道提交的外部可版权代码/文档补丁（无书面协议时仅可基于事实性问题反馈独立实现）。
