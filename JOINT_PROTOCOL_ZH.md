# 四核联合协议（`JP-1`–`JP-10`）

<p align="center">
  <a href="JOINT_PROTOCOL.md">English</a> · <strong>简体中文</strong> · <a href="README_ZH.md">README</a> · <a href="configs/mcp_client_readonly.json">Mode A 只读配置</a> · <a href="configs/mcp_client_full.json">Mode A 完整配置</a> · <a href="configs/shinobu_inbound_mcp.json">Shinobu 入站配置</a> · <a href="LICENSE">许可证</a>
</p>

> **契约基线**：`shinobu-suite` **`v0.1.0`** · **作者**：[`琢玹 (zanex-dev)`](https://github.com/zanex-dev) · **源仓**：[`zanex-dev/mystes`](https://github.com/zanex-dev/mystes) · **运行环境**：Python `>=3.15`（`dependencies = []`） · **CLI**：`shinobu-suite`
> **双许可边界**：本仓公开协议规范文档（`*PROTOCOL*.md`）、MCP 配置模板（`configs/*.json`）与前端槽位 Schema（`frontend/manifest.json`）按纯 [MIT](https://spdx.org/licenses/MIT.html) 条款开放，复制或再分发本协议规范、模板及其实质部分时须保留版权与许可声明。除上述白名单及自带声明的第三方材料外，其余全部文件均受 **`PolyForm-Noncommercial-1.0.0`** 非商业源码可见许可（[`LICENSE`](LICENSE)）约束；超出 Permitted Purpose 的使用须事先取得 zanex-dev 书面授权。`frontend/` 除 `manifest.json` 外的全部实现属于 PolyForm NC。
> **MIT 署名**：Copyright (c) 2026 zanex-dev。再分发时须保留版权与许可声明。

本规范定义四座正交微内核合体运行时的跨核线缆契约、资源所有权不变量、无头守护进程保证、可插拔外置前端插槽以及可选外围生态边界：

- **Mode A（Stdio 隔离 MCP 客户端）**：通过 [`configs/`](configs/) 中的 JSON 模板将各微内核隔离在独立 stdio 子进程中；外部 HTTP 观察者可独立访问运行中 suite 守护进程的只读 `/api/suite/pulse`。
- **Mode B（单进程显式装配与无头守护进程）**：通过 [`quad_fusion.py`](quad_fusion.py) 在单进程内一次性显式装配四核，并可由 [`shinobu_suite`](shinobu_suite/) 提供回环 HTTP 守护服务。

Mode A 与 Mode B 是面向同一数据目录的**互斥资源归属方式**，严禁同时以两种模式并发写入同一组 SQLite 数据库。

```text
  外置前端插槽（JP-9，显式 opt-in）          任意外部 MCP 宿主（Mode A，JP-7）
    --frontend-dir / SHINOBU_FRONTEND_DIR      configs/mcp_client_{readonly,full}.json
                    │                                            │
    Bearer /api/suite/pulse + HTTP/SSE              stdio JSON-RPC 2.0 (2024-11-05)
                    ▼                                            ▼
  ┌────────────────────────────────────────┐   ┌───────────────────────────────────┐
  │ Mode B：shinobu-suite（pid.lock，JP-8） │   │ Mode A：独立 stdio 微内核子进程     │
  │  shinobu-core ◄── reiji / rasen / jizai│   │  shinobu │ reiji │ rasen │ jizai  │
  └────────────────────────────────────────┘   └───────────────────────────────────┘
                    ▲
                    │ 可选零导入外围生态（JP-10）
                    │  · acerola-orion（只读遥测与统一星盘）
                    │  · agent-blindfold（向内护盾） / kiss-shot（向外加密卸载）
```

各单核权威契约：
- **Shinobu（`shinobu-core`）**：[PROTOCOL_ZH.md](https://github.com/zanex-dev/shinobu/blob/main/PROTOCOL_ZH.md) · [FRONTEND_PROTOCOL_ZH.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md)
- **零时迷子（`reiji-maigo`）**：[PROTOCOL_ZH.md](https://github.com/zanex-dev/reiji-maigo/blob/main/PROTOCOL_ZH.md)
- **螺旋风琴（`rasen-fuukin`）**：[PROTOCOL_ZH.md](https://github.com/zanex-dev/rasen-fuukin/blob/main/PROTOCOL_ZH.md)
- **自在法（`jizaihou`）**：[PROTOCOL_ZH.md](https://github.com/zanex-dev/jizaihou/blob/main/PROTOCOL_ZH.md)
- **可选猎户座（`acerola-orion`）**：[PROTOCOL_ZH.md](https://github.com/zanex-dev/acerola-orion/blob/main/PROTOCOL_ZH.md)

---

## JP-1: 基线兼容矩阵、单向拓扑与洁净室隔离

| 仓库 / 分发包 | 基线版本 | 核心职责 | CLI / Home 环境变量 |
| :--- | :---: | :--- | :--- |
| [`zanex-dev/shinobu`](https://github.com/zanex-dev/shinobu)（`shinobu-core`） | `1.6.0` | 宿主编排、冻结 L0 前缀、尾部追加对话记忆、HTTP/SSE | `shinobu` / `SHINOBU_HOME` |
| [`zanex-dev/reiji-maigo`](https://github.com/zanex-dev/reiji-maigo) | `0.4.0` | 双层工作记忆、双时态卡片、无损证据与三蜂整理 | `reiji` / `REIJI_MAIGO_HOME` |
| [`zanex-dev/rasen-fuukin`](https://github.com/zanex-dev/rasen-fuukin) | `0.7.0` | 前瞻意图、只读预演沙箱、注意力闸门与尾部耳语 | `rasen` / `RASEN_FUUKIN_HOME` |
| [`zanex-dev/jizaihou`](https://github.com/zanex-dev/jizaihou) | `0.9.0` | 受控四级执行瀑布流、JRP/1.1 状态槽与 0-Token 信号 | `jizai` / `JIZAIHOU_HOME` |
| [`zanex-dev/mystes`](https://github.com/zanex-dev/mystes)（`shinobu-suite`） | `0.1.0` | 联合协议、MCP 配置模板、显式装配、守护进程与前端插槽 | `shinobu-suite` / `SHINOBU_SUITE_HOME` |

- **零核心依赖**：运行时要求 Python `>=3.15`，`pyproject.toml` 声明 `dependencies = []`。四核分别独立安装，或在开发态并排检出于同级目录，由 `_ensure_sibling_repos_on_path()` 自动解析并清除空命名空间阴影；该查找不安装依赖，也不发现可选第五核。
- **单向依赖 DAG**：扩展严格朝公共微内核单向挂载（`jizaihou` → `{rasen-fuukin, reiji-maigo, shinobu-core}`；`{reiji-maigo, rasen-fuukin}` → `shinobu-core`）。集成层不得修改单核业务源码或引入额外传输框架；`shinobu-core` 与 `shinobu-suite` 均严禁直接导入任何可选外围模块。
- **洁净室门禁**：`shinobu-suite` 非豁免文件严禁出现硬编码本机用户目录、可选外围包污点、`urllib` 下载器引用或非法 UTF-8 字节。`doctor()` 与洁净室单测仅豁免根目录总览/协议文档（`README.md`、`README_ZH.md`、`JOINT_PROTOCOL.md`、`JOINT_PROTOCOL_ZH.md` 及兼容旧 `JOINT_GUIDE*.md`）与版本/构建/运行目录（`.git/`、`.suite-home/`、`_versions/`、`__pycache__/`、`.pytest_cache/`、`build/`、`dist/`、`.venv/`、`*.egg-info/`）；其余全部源码、JSON 配置、脚本与子目录 Markdown 均受严格扫描。

源码锚点：[`pyproject.toml`](pyproject.toml)、[`quad_fusion.py`](quad_fusion.py)（`_ensure_sibling_repos_on_path`）、[`shinobu_suite/cli.py`](shinobu_suite/cli.py)（`doctor`）、[`tests/test_suite.py`](tests/test_suite.py)（`test_purity_and_package_contract`）。

---

## JP-2: MCP 线缆契约、只读语义与防套娃红线

- **线缆封装**：采用 JSON-RPC `2.0`、MCP 协议版本 `2024-11-05`、UTF-8 NDJSON，跨服保守单帧上限为 **`8 MiB`**（Shinobu 与 Jizai 单帧上限 `8 MiB`，Reiji 与 Rasen 为 `16 MiB`）。
- **通道正交分离**：MCP stdio、JRP/1.1 回环状态槽与进程内 Python 钩子严格分离；诊断日志不得污染 MCP `stdout`。
- **握手核验**：调用方须核对初始化返回的 `protocolVersion` 与 `tools/list`。由于 Shinobu 入站客户端可能补齐服务端遗漏的版本号，不能仅凭该补齐值证明服务端显式声明了协议版本。

| 服务调用 | 暴露工具数 | 只读与落盘边界 |
| :--- | :---: | :--- |
| `shinobu mcp-serve` | `5` | 代理至已运行 Shinobu 守护进程；`chat` / `remember` 可写入 |
| `reiji mcp --read-only` | `8` 中的 `6` 个 | SQLite 只读模式，零本地数据写入 |
| `jizai mcp --read-only` | `26` 中的 `13` 个 | 零目标软件改动，但仍可能写入本地回执与 SQLite 记录 |
| `rasen mcp` / `rasen mcp --include-v2` | `5` / `7` | 写入意图与 tick 状态，无 `--read-only` 开关 |

- **未知即停与防套娃**：遇未知权限等级或不明执行状态须立即停止下游写入。严禁将 `shinobu mcp-serve` 配回同一 Shinobu 宿主的 `mcp_servers.json`，避免自指向 `shinobu_chat` 引发递归死循环与锁竞争。

源码锚点：各单核协议 MCP 章节、[`configs/`](configs/)、Shinobu `shinobu_core/mcp/client.py`（`McpStdioClient`、`McpClientManager`）。

---

## JP-3: 冻结 L0 前缀、尾部预算与来源信任边界

- **L0 前缀不可变**：装配层与插件必须保持各核冻结 L0 系统前缀逐字节不变。前缀字节稳定可避免主动击穿缓存，但不等同于推理后端承诺特定 KV 命中率。
- **有界尾部注入**：Mode B 的 `open_quad_fusion` 默认 `trailing_max_bytes=4096`、`before_turn_consume=False`。Shinobu 按 UTF-8 字节整块准入或舍弃尾块（计入分隔符与内建召回），始终保全原始用户文本与冻结 L0。预算为 `0` 时保全原提问且不消费 Rasen 耳语；启用预算而 `before_turn_consume=None` 时，宿主默认传入 `consume=False`。
- **确定性注入序**：Reiji 与 Rasen 按该顺序以优先级 `100` 注册，显式 Jizai 驾驶舱尾块以优先级 `110` 注册。
- **观察不等于授权**：模型可见的扁平尾部文本仅为观察上下文，绝不可作为授权依据。写回、意图编译与动作审批必须基于原始 `done.user_message` 与可信调用上下文。工具处理器接收原始凭据参数，在事件或轮次持久化前须完成脱敏。

源码锚点：[`quad_fusion.py`](quad_fusion.py)（`open_quad_fusion`、`attach_jizai_copilot_block`）、[`smoke_quad_fusion.py`](smoke_quad_fusion.py)（用例 1–3）、Shinobu 协议 `LT-3`。

---

## JP-4: 部分失败语义、领域回执校验与 `outcome_unknown` 熔断

- **独立存储（无第五协调库）**：四库保持独立，不实现第五协调库或跨库分布式事务。回放生产者须提供稳定操作 ID，消费者须在本地事务内去重；各库单独审计通过不代表跨库语义强一致。
- **MCP 错误门控**：`McpClientManager.build_tool_specs()` 可能将 `isError` 或传输异常转为错误文本而宿主工具事件仍为 `ok=True`。下游依赖写入前必须通过 `is_mcp_tool_error()` 或 `parse_mcp_domain_receipt()` 校验；stdio EOF 后应由宿主重连，不得假定绑定闭包自动恢复。
- **不明结果熔断**：Jizai 返回 `execution_state="outcome_unknown"` 时严禁自动重试或盲目视觉回退。规则熔断器进入 `blocked_unknown` 并上报 `outcome_unknown_blocked`，须先核验外部副作用后再显式解除（按 Jizai 单核契约通过更新规则或重建触发器解除；本套件不跨进程重启持久化熔断态）。

源码锚点：[`quad_fusion.py`](quad_fusion.py)（`extract_mcp_error`、`is_mcp_tool_error`、`parse_mcp_domain_receipt`）、[`smoke_quad_fusion.py`](smoke_quad_fusion.py)（用例 5）、Jizai 协议 §2.2 / §3.4。

---

## JP-5: 跨核域映射、真实探针实证与超时熔断边界

- **域映射契约**：`map_jizai_domain_to_memory()` 保留 `proj`、`infra`、`research`、`companion`、`life`；将 `reality`、`cdp`、`process`、`window`、`memory_slot`、`signal` 映射为 `infra`；其余未识别值回退为 `proj`。
- **证据与拦截位置**：Reiji 证据区间必须记录 `append_turn()` 返回的真实轮次序号，严禁猜测偏移量。执行拦截须放在 Jizai `policy_guard`，不能依赖异常隔离的 `before_act`；`rasen.turn.ingested` 仅为编译后通知。
- **真实探针门禁**：显式将 `JizaiRasenPlugin` 挂载至当前沙箱，并通过 `require_live_probe_briefing()` 强制校验真实读数：`has_delta` 须严格为 `True`、`raw_facts` 须为映射，拒绝报错及 `{default_ready, timeout, error, busy, circuit_open, invalid_result, cancelled, closed}` 状态。`default_ready` 表示缺少真实探针证据；该辅助函数不独立认证遥测来源，也不实施穷尽成功态白名单。
- **超时与线程语义**：Rasen 单核默认探针超时 `3.0s`、总在途 `16` / 单目标 `2`、深度 `6`、条目 `1024`、事实字节 `65536`，连续超时 `3` 次后熔断冷却 `30.0s`。不可中断工作线程无法强杀，协作式探针须响应取消信号。不可假设统一钩子超时——Shinobu 钩子为同步串行执行。

源码锚点：[`quad_fusion.py`](quad_fusion.py)（`map_jizai_domain_to_memory`、`require_live_probe_briefing`）、[`smoke_quad_fusion.py`](smoke_quad_fusion.py)（用例 4/6）、Rasen 协议 §3.4、Jizai 协议 §4。

---

## JP-6: 资源所有权、确定性关闭序与恢复点一致性

- **进程内单一所有者**：`<home>` 下的 `shinobu/memory.db`、`reiji_maigo/reiji_maigo.db`、`rasen_fuukin/rasen_fuukin.db`、`jizaihou/jizaihou.db` 在进程内各自仅有唯一引擎/存储所有者。`ReijiCardBridge` 复用既有 `ReijiMemoryEngine`，不另开可写连接。显式装配关闭自动插件发现，采用同步 Reiji 速记与 Rasen 摄入。
- **确定性关闭序**：将 `QuadFusionSession` 作为上下文管理器使用。`close()` 幂等，严格按所有权逆序关闭：驾驶舱退订 → Shinobu 存储 → Shinobu 内核（清理已挂插件） → Rasen 引擎 → 卡片桥 → Reiji 引擎，并尝试执行全部步骤后再抛出首个关闭异常。构造失败时的清理尽力而为并保留原始异常，不等同于数据库写入事务回滚。
- **原子恢复点**：Reiji 与 Rasen 的数据库快照、保险库/密钥材料及外部审计锚必须作为同一恢复点成套备份与恢复。遇审计锚不一致须保留现场并告警，严禁自动重签。各核审计链与封签分别校验；守护进程关闭底层 SQLite 引擎前须先排空活跃请求。

源码锚点：[`quad_fusion.py`](quad_fusion.py)（`QuadFusionSession.close`、`open_quad_fusion`）、[`shinobu_suite/cli.py`](shinobu_suite/cli.py)（`serve`）、Reiji / Rasen 安全协议章节。

---

## JP-7: Mode A — Stdio 隔离 MCP 客户端与配置模板

- **配置模板（`configs/`）**：
  - [`mcp_client_readonly.json`](configs/mcp_client_readonly.json)：Reiji 与 Jizai 只读观察配置（遵守 JP-2 落盘限定）。
  - [`mcp_client_full.json`](configs/mcp_client_full.json)：将四核作为独立 stdio MCP 服务端并装。
  - [`shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json)：仅含其余三服（`disabled=false`、`timeout_sec=15.0`），供入站宿主方案复制至 `<SHINOBU_HOME>/mcp_servers.json`；禁止在同一宿主同时叠加进程内重复挂载。
- **目录隔离**：将 `<SHINOBU_HOME>`、`<REIJI_MAIGO_HOME>`、`<RASEN_FUUKIN_HOME>`、`<JIZAIHOU_HOME>` 替换为各自独立目录。Rasen 接收与 Reiji 相同的 `REIJI_MAIGO_HOME`。启动 `shinobu mcp-serve` 前须先运行 `shinobu serve --home <SHINOBU_HOME>`；若需关闭插件自动发现，须对守护进程本身设置 `SHINOBU_DISABLE_PLUGINS=1`（代理子进程的环境变量不会重配已运行的守护进程）。
- **HTTP 观察边界**：外部 HTTP 客户端可独立向运行中的 Mode B suite 守护进程发起鉴权 `GET /api/suite/pulse`（JP-8）。单独的 Shinobu 单核守护进程与 Mode A JSON 配置均不提供该 suite 专属路由，也不做 HTTP 到 MCP 的协议转换。

源码锚点：[`configs/`](configs/)、[`tests/test_suite.py`](tests/test_suite.py)（`test_mode_a_configs_and_stdio_with_mode_b_daemon`）。

---

## JP-8: Mode B — 单进程显式装配、无头守护进程与单写锁

- **显式装配（`open_quad_fusion`）**：在单进程内依次构造 Reiji、共享 `ReijiCardBridge`、Rasen、Jizai 与 Shinobu，三插件各挂一次，显式接入沙箱探针与 Jizai 驾驶舱尾块。默认推理引擎为 `MockEngine`（生产环境需显式注入真实引擎）；`read_only=True` 作用于 Reiji/Jizai 集成，不代表 Rasen 或整套装配零磁盘写入。
- **CLI 与 Home 优先级**：命令行入口为 `shinobu-suite`（`shinobu_suite.cli:main`）与 `python -B -m shinobu_suite`。`init`、`start`、`stop`、`status`、`doctor` 均支持 `--home` 与 `--json`。Home 优先级：`--home` > `SHINOBU_SUITE_HOME` > `~/.shinobu-suite`。`init` 创建四核目录并在缺失时写入元数据 `suite.json`（非运行期配置加载器）；便捷脚本 [`scripts/install.ps1`](scripts/install.ps1) 与 [`scripts/start.ps1`](scripts/start.ps1) 默认使用仓库内 `.suite-home`。
- **回环守护进程**：`start` 支持 `--host`（接受 `127.0.0.1`、`localhost`、`::1`，当前统一绑定 IPv4 `127.0.0.1`）、`--port`（`0..65535`，默认 `18790`，`0` 表示动态空闲端口）、`--foreground` 与 `--frontend-dir`。后台启动写入 `<home>/daemon.log`，最多等待 `20s`，默认关闭 heartbeat。
- **安装与就绪**：Windows `install.ps1` 与 macOS/Linux `install.sh` 校验 Python 3.15+ 和 pip，固定用 `--no-deps --no-build-isolation --editable` 安装。Windows 传 `-Port` / `-FrontendDir` 联动 `app.ps1`（`-Foreground` 选择 `start.ps1`）；Unix `--start` 联动 `app.sh`。Windows CMD 启停入口与 PowerShell `app.ps1` 共用版本探测，快捷方式指向 CMD。后台以一次性 `SHINOBU_SUITE_START_NONCE` 对应原子状态及存活 daemon PID 判断就绪，兼容 Windows venv 壳与真实进程 PID 不同。缺核时 `doctor`、`status`、`stop` 仍可用。同级发现检查源码父目录、cwd、cwd 父目录与 `MYSTES_WORKSPACE`，接受 `shinobu`/`shinobu-public`、`reiji-maigo`、`rasen-fuukin`、`jizaihou`；只有同时存在 `pyproject.toml` 与 `shinobu_suite/` 才按源码仓扫描污染，避免误扫安装目录 `site-packages`。
- **单写互斥锁（`single-writer`）**：通过独占创建 `<home>/runtime/pid.lock` 获取；状态经 `runtime/state.tmp` 原子替换 `runtime/state.json` 发布。重复启动直接拒绝，不抢锁也不向无关 PID 发信号。`status` 区分 `running`、`stopped` 与 `stale_or_starting`（瞬时空锁不等同于已确认运行）。`stop` 校验 PID 与回环端点一致后发送鉴权 `POST /api/suite/stop`，最多等待 `20s` 直至锁移除且进程退出；仅当记录 PID 已不存在时清理陈旧元数据。
- **只读脉搏（`GET /api/suite/pulse`）**：须携带守护进程 Bearer 令牌，并通过 `chat_lock` 与同样持锁的聊天/状态操作串行化。仅返回 `frontend`、`active_episode_id` 及四个 `cores` 的计数与健康布尔值——严禁泄露对话正文或令牌，且零文件/WAL/审计/陈旧槽位写入（直接读取 Jizai 计数，绕过槽位发现清理路径）。该接口是本地 suite 快照，不等同于 `orion.pulse.v1`，也不约束无关外部写入进程。

源码锚点：[`quad_fusion.py`](quad_fusion.py)、[`shinobu_suite/cli.py`](shinobu_suite/cli.py)、[`shinobu_suite/process.py`](shinobu_suite/process.py)、[`shinobu_suite/runtime.py`](shinobu_suite/runtime.py)、[`scripts/`](scripts/)。

---

## JP-9: 外置前端插槽协议

**上游继承声明**：前端 Harness 契约由 Shinobu 原生 [FRONTEND_PROTOCOL_ZH.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md) / [FRONTEND_PROTOCOL.md](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md) 权威定义，同为 **`MIT`** 许可；由 `shinobu_core.ui.frontend_slot` 与 `DaemonServer` 原生实现，`shinobu-suite` 直接继承，不另起并行契约。

继承范围包括安全静态伺服（穿越/符号链接越界返回 `403 {"error": "unsafe_or_missing_static_file"}`、Windows 安全 MIME、`HEAD`、单区间 `Range 206` / `416`）、保留路由（`/api/*`、`/v1/*`、`/v1`、`/health`、`/state`、`/events`、`/chat`、`/sleep`、`/mcp`，以及 `/ui` 永久内置兜底）、Bearer 鉴权与立即清洗 `#token=`、完整 HTTP/SSE 线缆契约。其中包括 `/chat` 与 `/events` 双通道取消及 `/api/chat/cancel`、数字/ISO `Event.ts` 鸭子解析（`LT-1`）、5×5 伴侣状态机，以及既有伴侣扩展口 `/api/compat`、`/v1/*`、`/api/avatar`、`/api/tts`、`/api/bubble`。上游显式 **Non-Goals** 同样适用：严禁前端篡改冻结 L0、注入本地向量记忆或竞争对话历史，严禁在伴侣舞台堆叠边缘状态机监控面板。

**四核套件增量契约（Mystes Delta）**：

1. **启动期选源优先级**（构造守护进程时一次确定，改源需重启）：
   1. 命令行参数 `--frontend-dir <DIR>`
   2. 环境变量 `SHINOBU_FRONTEND_DIR`
   3. 随包 [`frontend/manifest.json`](frontend/manifest.json) 默认 `"active": true`，统一用于 `app`、`start` 和所有脚本
   4. 未激活、缺失、损坏或不安全时，自动回退 Shinobu 内建控制台（`render_console_html()`）；`/ui` 始终可用。
   套件将随包目录传为 `frontend_manifest_dir`，替代单核 home 下的清单位置。参数/环境变量来源无需清单；高优先级目录无效时直接回退内建，不继续尝试低优先级来源。安全入口始终为 `index.html`；清单仅解释字面量 `"active": true`，其余字段均为描述元数据。
2. **套件扩展路由**：
   - `GET /api/suite/pulse`（JP-8）要求 Bearer 鉴权、`chat_lock` 串行、严格只读零写入。兼容单核/四核的前端收到已鉴权 `404` 时必须优雅折叠为独立单核模式，不阻塞对话、不反复轮询缺失路由；`401` 则需刷新凭据。
   - `POST /api/suite/stop` 要求 Bearer 鉴权，触发套件优雅停机。
3. **UI 职责边界**：伴侣舞台与对话体验归属外置前端插槽；多核运维/配额/缓存遥测与冷库控制台可选交由 `acerola-orion`（JP-10）。两者彼此解耦，不在伴侣侧边硬塞边缘状态机监控面板。

源码锚点：上游 [`shinobu_core/ui/frontend_slot.py`](https://github.com/zanex-dev/shinobu/blob/main/shinobu_core/ui/frontend_slot.py) 与 `DaemonServer`；本仓 [`shinobu_suite/daemon.py`](shinobu_suite/daemon.py)（`SuiteHandler`、`SuiteDaemon`）、[`shinobu_suite/runtime.py`](shinobu_suite/runtime.py)（`select_frontend`、`pulse`）、[`frontend/manifest.json`](frontend/manifest.json)、[`tests/test_suite.py`](tests/test_suite.py)。

---

## JP-10: 可选生态外围、V1 适用边界、V2 扩展槽位与合规自证

### 10.1 可选旁路观测与操作台 — `acerola-orion`（`v2.5.0`）

`acerola-orion` 仅为可选可插拔能力，绝非 suite 强依赖，且严禁在 `shinobu-core` 或 `shinobu-suite` 中直接导入。移除任意 Orion 桥接后，四座核心微内核必须继续独立可用。

- **挂载方向与开关**：Orion 面向 Shinobu 的可选插件通过 `shinobu.plugins: orion` 单向挂载（提供 `orion_pulse_status` 工具，Mode B 不自动发现）；Orion UI 桥通过 `acerola_orion.plugins: shinobu_bridge` 挂载于 Orion 内部。现役禁用开关为 Orion 侧 `ACEROLA_ORION_DISABLE_PLUGINS` / `ACEROLA_ORION_DISABLED_PLUGINS`（含 `shinobu_bridge` / `ShinobuBridgePlugin`）与 Shinobu 侧 `SHINOBU_DISABLE_PLUGINS` / `SHINOBU_DISABLED_PLUGINS`（入口名 `orion`）。
- **只读遥测契约**：通过 `acerola-orion pulse --json --home DIR` 与 `acerola-orion mcp --read-only --home DIR`（仅暴露 `orion_pulse`、`orion_eoq_status`）获取只读统计；两者均绕过插件发现、不创建数据目录，Ledger 以 `mode=ro&immutable=1` 仅读已检查点计数且不强制 WAL checkpoint，严禁写回 Vault/Ledger 或修改宿主冻结 L0。缓存快照不代表当前实时连通。
- **UI 桥接传输与有界保护**：读取显式 `endpoint_path` 或 `<base>/runtime/endpoint.json`（优先级 `home` > `SHINOBU_HOME` > `SHINOBU_SUITE_HOME/shinobu` > `~/.shinobu`）。仅允许直连数字回环 `127.0.0.1` / `::1`（`localhost` 不经 DNS 直接归一为 `127.0.0.1`），校验 `1..65535` 端口、可选一致 HTTP URL 与非空无换行 Bearer 令牌。已实装硬边界：JSON **`1 MiB`**、SSE 帧 **`64 KiB`**、连接超时 **`0.25s`**、SSE 读取预算 **`0.5s`**、成功气泡发送单调冷却 **`60s`**（最多 1 个气泡请求在途）。雷达气泡仅发白名单阶段与非负 token 数固定文本（`source="external"`、`label="acerola_orion"`、`respect_quiet=true`）；匹配 label **或** source 的回声一律忽略，静音/冷却丢弃不补发，遇 HTTP `401`/`403` 立即停止观测。显式 UI 审批/取消操作独立于只读观测；自动雷达气泡是协议唯一明确限定的向 Shinobu 写入例外。

### 10.2 可选正交安全外围（零运行耦合）

以下两座兄弟仓可在外围正交叠加，不与 `shinobu-suite` 产生任何代码导入或运行强耦合：
- **向内隐私防线 — [`agent-blindfold`](https://github.com/zanex-dev/agent-blindfold)（`v1.2.0`）**：经宿主 `PreToolUse` 钩子物理隔离本机个人媒体文件，完全运行于本套件进程图之外。
- **向外密文卸载 — [`kiss-shot`](https://github.com/zanex-dev/kiss-shot)（`v1.3.0`）**：通过端到端 `AES-256-GCM` 密文信箱将重推理安全卸载至不可信云 GPU，仅在显式引擎/工作节点边界衔接。

### 10.3 V1 适用边界（Non-Goals）与 V2 扩展预留位（`Filter / Denoiser`）

- **V1 适用边界**：V1 面向异步个人助手场景，不适合向超长同步编码主窗口无筛选大水漫灌；不提供多租户公网托管、跨库分布式事务或跨核语义压缩。
- **V2 预留槽位**：跨核语义去噪、信息筛选与多插件 Token 预算仲裁统一预留至 **V2 `Filter / Denoiser`** 扩展层，与各单核 `PROTOCOL_ZH.md` 保持口径一致。

### 10.4 可执行合规自证（Conformance）

任何合规部署、衍生改造或外置前端接入，在仓库根目录执行以下 3 条离线验收均须全绿通过：

```powershell
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest tests/test_suite.py -v
python -B -m shinobu_suite doctor --home <已初始化的-home> --json
```

- `smoke_quad_fusion.py`：实跑 6 条离线融合用例（含 4 项反例：L0/尾预算、MCP 错误门控、真实探针拒绝 `default_ready`、`outcome_unknown` 熔断）。
- `tests/test_suite.py`：校验双语协议证书、洁净室双扫描器、真实 Mode A stdio 握手、Mode B 生命周期、`chat_lock` 串行只读 `/api/suite/pulse`、外置前端优先级与穿越 `403` 防护及 `single-writer` 锁。
- `shinobu_suite doctor`：核验四核可导入、初始化目录齐全、单写锁状态健康且仓库零洁净室污点。
