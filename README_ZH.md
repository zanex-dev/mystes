# 密斯提斯 · Mystes（`shinobu-suite`）— 四核合体套件与联合嵌合协议

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="JOINT_GUIDE_ZH.md">👤 3 分钟傻瓜指南</a> · <a href="AGENTS.md">🤖 丢给 AI 自动装 (AGENTS.md)</a> · <a href="JOINT_PROTOCOL_ZH.md">📜 联合协议 (JP-1..10)</a> · <a href="CHANGELOG_ZH.md">更新日志</a> · <a href="LICENSE">许可协议</a>
</p>

<p align="center">
  <a href="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml"><img src="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Python-%3E%3D3.15%20Stdlib-3776AB" alt="Python >=3.15 标准库" />
  <img src="https://img.shields.io/badge/Core%20Deps-0-059669" alt="零第三方依赖" />
  <img src="https://img.shields.io/badge/Code-PolyForm%20NC%201.0-e11d48" alt="源码：PolyForm NC 1.0" />
  <img src="https://img.shields.io/badge/Spec%20%26%20Templates-MIT-2563eb" alt="协议与模板：MIT" />
</p>

**密斯提斯（Mystes，`shinobu-suite`）** 是一套一键装机套件，把本地 AI 助手最常用的四项能力——**长期记忆、低打扰主动提醒、防翻车软件操控和桌面伴侣界面**——拼在一起直接跑在你的电脑上，不用搭外部数据库，也不用装一堆第三方依赖包。

- **四合一本地协作**：把主对话助手（`shinobu`）、长期记忆（`reiji-maigo`）、条件提醒（`rasen-fuukin`）和安全执行（`jizaihou`）装在同一个本地服务里，互不打架，也可以按需拆开单用。
- **零外部依赖、数据留在本机**：只靠 Python 自带标准库运行，不用装 Docker 或外部数据库，所有数据只存在你自己的本地目录里。
- **省 Token、界面随心换**：尽量复用聊天缓存帮你省费用，随包自带 4 套可切换的桌面风格，不想用外置界面也能一键退回内置控制台。
- **快速上手**：新手直接看 [**3 分钟傻瓜装机指南（`JOINT_GUIDE_ZH.md`）**](JOINT_GUIDE_ZH.md) 或跳转下方 [快速上手命令](#quick-start)；想让 AI 编程助手自动帮你装，把 [**`AGENTS.md`**](AGENTS.md) 丢给它就行。

> **⚠️ 初代原型说明与使用边界**：
> 1. **初代原型机（Gen-1）**：目前全套功能已经跑通，但它仍是**第一代实验性原型**，后续会结合真实日常使用反馈持续**大刀阔斧地迭代和重构**，并非最终定型版。
> 2. **适用节奏与多窗并发边界**：它更适合“单人异步个人助手”的日常节奏，**不适合一次性灌入超长上下文的大水漫灌式工作流**；更重要的是，目前**解决不了在同一个工作区里同时开多个窗口并并行跑执行窗所产生的超高过程噪声问题**。我们不会把复杂的清洗逻辑硬塞进现有四个内核，而是已经在协议里留好插槽，交给下一代独立的**前置降噪过滤器（V2 Filter）**模块去解决。
> 3. 技术边界与预留插槽定义见 [四核联合协议（`JOINT_PROTOCOL_ZH.md`）](JOINT_PROTOCOL_ZH.md#jp-10-可选生态外围v1-适用边界v2-扩展槽位与合规自证)。

> 💡 **阅读提示**：分割线以上尽量用大白话讲清它能干嘛、怎么上手；分割线以下是偏深入的原理、架构与安全细节。如果看到任何没看懂的术语或机制，直接把本页或协议文件发给你的 AI 助手，让它用白话给你讲清楚就行。如果你是来接入、审计或二次开发的 **AI 编程助手 / 架构师**，请直接阅读 [AGENTS.md](AGENTS.md) 与 [JOINT_PROTOCOL_ZH.md](JOINT_PROTOCOL_ZH.md)。

---

> **技术定位**：**密斯提斯（Mystes，分发包 `shinobu-suite`）** 是一套**本地优先、缓存锁定的微内核智能体运行时与治理基座**——作为四座零依赖 Python 3.15+ 微内核的一键合体装配容器、无头单写守护进程、外置前端插槽与权威 **四核联合协议（`JP-1`–`JP-10`）**，四核之间零反向硬导入，不额外引入第五协调库或第三方依赖。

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

<a id="quick-start"></a>

## 快速上手（Mode B）

```powershell
# 1. 零依赖可编辑安装并初始化本地 suite 数据目录
.\scripts\install.ps1

# 2. 执行健康体检与洁净室扫描
python -B -m shinobu_suite doctor --home .\.suite-home --json

# 3. 日常一键启动应用（自动拉起/复用后台，并默认加载新版四主题伴侣前端 frontend/）
python -B -m shinobu_suite app --home .\.suite-home

# 4. 查询运行状态或优雅停机
python -B -m shinobu_suite status --home .\.suite-home --json
python -B -m shinobu_suite stop --home .\.suite-home --json
```

- **日常使用该拉哪个**：直接用 `shinobu_suite app`、Windows 双击 `scripts/Mystes.cmd`（停机双击 `scripts/Stop-Mystes.cmd`，运行 `.\scripts\app.ps1 -CreateShortcut` 可放桌面图标），或 macOS/Linux 运行 `./scripts/app.sh`（`--stop` 停机）——默认打开**随包新版四主题伴侣前端（`frontend/`）**；关闭窗口后后台仍运行，请用停机入口退出。
- **所有入口统一前端**：`app`、无头 `start` 和脚本都默认提供新版 `frontend/`。用 `--frontend-dir <DIR>` 显式覆盖，`--browser` 打开普通标签页，`--no-open` 只启动后台。

Windows 用 `install.ps1` 安装并初始化；传入 `-Port` 或 `-FrontendDir` 时会联动 `app.ps1`，只有 `-Foreground` 才联动 `start.ps1 -Foreground`。macOS/Linux 用 `./scripts/install.sh` 安装、`./scripts/app.sh` 启动，也可用 `./scripts/install.sh --start --port 0` 一步完成。两端均要求 Python 3.15+ 和 pip，优先仓内及已激活的虚拟环境，安装固定使用 `--no-deps --no-build-isolation`。非 editable 安装可从当前工作目录或 `MYSTES_WORKSPACE` 指定的父目录发现同级核仓；缺核时 `doctor` 返回具体诊断。

### 外置前端插槽（`JP-9`）

Mystes 直接复用 `shinobu-core` 原生 `shinobu_core.ui.frontend_slot` 与 `DaemonServer`，一套兼容伴侣前端可同时用于单装 Shinobu 和四核合体。共用机制由上游[前端 Harness 协议](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md)与[30 秒换壳指南](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE_ZH.md)定义，启动时按以下优先级选择：

1. 命令行 `--frontend-dir <DIR>`
2. 环境变量 `SHINOBU_FRONTEND_DIR`
3. 随包 [`frontend/manifest.json`](frontend/manifest.json)（默认 `"active": true`）
4. 未激活、缺失、损坏或不安全时自动回退至 Shinobu 内建控制台（`render_console_html()`）

`/ui` 永久保留为内置控制台兜底；静态穿越 `403` 防护、Windows 安全 MIME、`HEAD` 与单区间 `206` / `416` 均直接继承单核实现。本仓的前端增量仅为随包 [`frontend/manifest.json`](frontend/manifest.json) 入口与 Bearer 鉴权、零写入只读 `GET /api/suite/pulse`；兼容前端在单核返回 `404` 时隐藏该可选视图。套件契约详见 [`JOINT_PROTOCOL_ZH.md` — JP-9](JOINT_PROTOCOL_ZH.md#jp-9-外置前端插槽协议)。

#### 随包参考前端四套主题预设（1440×900）

| `moss-tactical`（苍苔战术） | `endfield-paper`（终末地宣纸） |
| :---: | :---: |
| ![Mystes 外置前端 — moss-tactical](assets/screenshots/preset-moss-tactical_v1.png) | ![Mystes 外置前端 — endfield-paper](assets/screenshots/preset-endfield-paper_v1.png) |
| **`monet-linen`（莫奈亚麻 / `origami`）** | **`phantom-crimson`（怪盗绯红 / `slash`）** |
| ![Mystes 外置前端 — monet-linen](assets/screenshots/preset-monet-linen_v1.png) | ![Mystes 外置前端 — phantom-crimson](assets/screenshots/preset-phantom-crimson_v1.png) |

---

## 定位与初代（Gen-1）坦诚说明

- **准确定义**：Mystes 不是传统大一统 Agent 框架，也不是套壳聊天前端。它把大模型视为无状态、易失忆、高耗电的“裸 CPU”，用纯 Python 3.15+ 标准库替其补齐外部的**本地优先、缓存锁定的微内核智能体运行时与治理基座**（微内核子系统、主板总线与治理控制面）；伴侣界面只是遵守 `JP-9` 协议的可热插拔外壳。
- **初代多窗并发噪声边界（`JP-10.3`）**：呼应上文白话说明，现阶段在**同一工作区多窗口 / 并行执行窗**场景下产生的上游高并发过程噪声尚无法从源头消除；该能力不会硬塞进现有微内核，而是按 [`JP-10`](JOINT_PROTOCOL_ZH.md#jp-10-可选生态外围v1-适用边界v2-扩展槽位与合规自证)（`JP-10.3`）正式预留为后续独立的 **V2 `Filter / Denoiser`** 扩展槽位。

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
