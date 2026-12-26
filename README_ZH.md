# 密斯提斯 · Mystes

[English](README.md) · **简体中文** · **[📖 阅读原文](https://github.com/zanex-dev/mystes/blob/4c7f757a4e598ee2314940e09a37a0255e05fa0a/README_ZH.md)** · [离线试用](#quick-start) · [安装指南](JOINT_GUIDE_ZH.md) · [接入已有助手](#mcp) · [联合协议](JOINT_PROTOCOL_ZH.md) · [更新日志](CHANGELOG_ZH.md) · [许可](LICENSE)

**「血量掉到 50 以下，叫我一声。」**

假如角色还剩 42 点血，助手就该提醒你了。可要是还没连上游戏呢？它得先确认自己真的读到了血量。

Mystes 把聊天、记忆、提醒和查看软件状态的工具接到一起。下面有个小例子，没装游戏也能试试这两种情况。

- **想试这几个工具怎样配合**，跟着下面的例子运行。记得把 Mystes 和四个配套项目都下载好。
- **想用自己的模型聊天、记笔记或定闹钟**，可从单独的 [Shinobu](https://github.com/zanex-dev/shinobu/blob/main/README_ZH.md) 开始。Mystes 自带的启动命令使用模拟引擎，只会复述消息。
- **已经在用 Codex 等支持 MCP 的客户端**，可以[选一份工具配置](#mcp)，继续用原来的聊天窗口和模型。

<p align="center">
  <a href="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml"><img src="https://github.com/zanex-dev/mystes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Python-%3E%3D3.15%20Stdlib-3776AB" alt="Python >=3.15 标准库" />
  <img src="https://img.shields.io/badge/Core%20Deps-0-059669" alt="零第三方依赖" />
  <img src="https://img.shields.io/badge/Code-PolyForm%20NC%201.0-e11d48" alt="源码：PolyForm NC 1.0" />
  <img src="https://img.shields.io/badge/Spec%20%26%20Templates-MIT-2563eb" alt="协议与模板：MIT" />
</p>

<a id="quick-start"></a>

## 不用账号，先跑一次离线示例

准备 **Python 3.15 或更新版本** 和 **Git**。在一个空文件夹中打开终端。五个仓库要放在同一级目录，已经下载好的可以跳过。下载完成后无需再安装 Python 包或数据库服务。

```bash
git clone https://github.com/zanex-dev/mystes.git
git clone https://github.com/zanex-dev/shinobu.git
git clone https://github.com/zanex-dev/reiji-maigo.git
git clone https://github.com/zanex-dev/rasen-fuukin.git
git clone https://github.com/zanex-dev/jizaihou.git
cd mystes
python -B smoke_quad_fusion.py
```

最后看到 **`ALL 6 QUAD-FUSION SMOKE CASES PASSED`** 就表示六个示例都跑通了。上面的生命值检查是[第 4 个用例](smoke_quad_fusion.py#L146-L208)。它在本机模拟一个游戏，只有实际读到 `42` 才通过检查。脚本使用临时数据，运行结束后自动清理。

## 打开本机应用（Mode B）

在刚才的 `mystes` 目录运行下面的命令。Windows 用户也可以双击 `scripts/Mystes.cmd`。

```bash
python -B -m shinobu_suite app --home .suite-home --port 0
```

首次启动会创建 `.suite-home` 保存数据，自动选择可用的本机端口并打开窗口。点左侧「四核脉搏与工坊」里的「四核/审批」，可以分别查看 **SHINOBU、REIJI、RASEN、JIZAI** 的状态。

**关掉窗口后服务仍在运行。** 再次运行 `app` 会复用它。用下面两条命令分别查看状态、停止服务。Windows 也可双击 `scripts/Stop-Mystes.cmd` 停止。

```bash
python -B -m shinobu_suite status --home .suite-home --json
python -B -m shinobu_suite stop --home .suite-home
```

**只收到 `[mock]` 开头的回复？** 这是当前 `app` 和 `start` 的预期行为。若想保留整套组合并接入真实模型，开发者可在 Python 中给 [`open_quad_fusion(..., engine=...)`](quad_fusion.py) 传入自己的引擎。启动命令没有 `--engine` 选项。外部模型接收哪些数据取决于你的接入方式。

<details>
<summary>查看四套主题和其他启动方式</summary>

| `moss-tactical`（苍苔战术） | `endfield-paper`（终末地宣纸） |
| :---: | :---: |
| ![Mystes 外置前端 — moss-tactical](assets/screenshots/preset-moss-tactical_v1.png) | ![Mystes 外置前端 — endfield-paper](assets/screenshots/preset-endfield-paper_v1.png) |
| **`monet-linen`（莫奈亚麻 / `origami`）** | **`phantom-crimson`（怪盗绯红 / `slash`）** |
| ![Mystes 外置前端 — monet-linen](assets/screenshots/preset-monet-linen_v1.png) | ![Mystes 外置前端 — phantom-crimson](assets/screenshots/preset-phantom-crimson_v1.png) |

- 给 `app` 加 `--browser` 可用普通浏览器标签页，`--no-open` 只启动后台。`start` 适合脚本调用。更换界面前先停止已有服务。
- macOS/Linux 可运行 `./scripts/app.sh` 和 `./scripts/app.sh --stop`。需要安装命令行入口时，在 Windows 用 `.\scripts\install.ps1`，在 macOS/Linux 用 `./scripts/install.sh`。安装脚本需要 pip。[安装说明](JOINT_GUIDE_ZH.md)
- 若出现 `Missing core modules`，核对上面四个配套项目的文件夹名称和位置，或将 `MYSTES_WORKSPACE` 指向它们的父目录。也可在同一 Python 环境中分别安装这四个项目。

</details>

<a id="mcp"></a>

## 用已有的 AI 客户端（Mode A）

MCP 是助手调用外部工具的一种方式。先按[安装指南第 4 节](JOINT_GUIDE_ZH.md)安装要用的命令行工具，再选择一份配置，把尖括号中的路径替换成各自独立的绝对路径。**Mode A 和 Mode B 请使用不同的数据目录**，避免两个程序同时写入同一个数据库。

| 想做什么 | 配置 | 需要注意 |
| --- | --- | --- |
| 先试只读查询 | [只读模板](configs/mcp_client_readonly.json) | 只连接零时迷子和自在法，二者均使用 `--read-only`。自在法仍可在本机保存操作记录。 |
| 让已有客户端调用全部四个工具 | [完整模板](configs/mcp_client_full.json) | 先在另一个终端运行 `shinobu --home "<SHINOBU_HOME>" serve`，让目录与模板一致。 |
| 让独立运行的 Shinobu 调用另外三个工具 | [Shinobu 模板](configs/shinobu_inbound_mcp.json) | 放到 `<SHINOBU_HOME>/mcp_servers.json`。保持模板里只有另外三个工具，避免 Shinobu 调用自己。 |

## 四个项目各做什么

| 项目 | 联合协议基线 | 在组合里做什么 | 接口文档 |
| --- | --- | --- | --- |
| [忍野忍](https://github.com/zanex-dev/shinobu) | `1.6.0` | 接收消息，管理会话，提供网页和对话接口。 | [协议](https://github.com/zanex-dev/shinobu/blob/main/PROTOCOL_ZH.md) |
| [零时迷子](https://github.com/zanex-dev/reiji-maigo) | `0.4.0` | 保存项目决定和出处，方便以后查证。 | [协议](https://github.com/zanex-dev/reiji-maigo/blob/main/PROTOCOL_ZH.md) |
| [螺旋风琴](https://github.com/zanex-dev/rasen-fuukin) | `0.7.0` | 记录提醒条件，检查什么时候值得打断你。 | [协议](https://github.com/zanex-dev/rasen-fuukin/blob/main/PROTOCOL_ZH.md) |
| [自在法](https://github.com/zanex-dev/jizaihou) | `0.9.0` | 读取已连接软件的状态，按授权执行操作。 | [协议](https://github.com/zanex-dev/jizaihou/blob/main/PROTOCOL_ZH.md) |

Mystes（`shinobu-suite`）目前是面向个人使用的实验版本。它适合一人陆续处理几件事。多个窗口同时在一个工作区里执行任务时，交错的日志和中间步骤仍会混在一起。后续过滤方案见[联合协议 JP-10](JOINT_PROTOCOL_ZH.md#jp-10-可选生态外围v1-适用边界v2-扩展槽位与合规自证)。

<details>
<summary>开发者参考、界面接入与可选项目</summary>

- **运行方式**　[`quad_fusion.py`](quad_fusion.py) 在一个进程中连接四个组件，各自保留数据存储。[本地服务](shinobu_suite/) 绑定 `127.0.0.1`，用 `<home>/runtime/pid.lock` 避免重复启动。数据目录与关闭顺序见[联合协议](JOINT_PROTOCOL_ZH.md)。
- **界面**　启动时按 `--frontend-dir`、`SHINOBU_FRONTEND_DIR`、[随包配置](frontend/manifest.json) 的顺序选择，`/ui` 始终保留内置控制台。兼容界面可用 Bearer 令牌访问只读的 `GET /api/suite/pulse`，连接单独的 Shinobu 时遇到 `404` 应隐藏组合状态面板。详见[前端协议](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md)、[更换界面](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE_ZH.md)和 [JP-9](JOINT_PROTOCOL_ZH.md#jp-9-外置前端插槽协议)。
- **可选项目**　[用量记录](https://github.com/zanex-dev/acerola-orion)、[本机媒体访问控制](https://github.com/zanex-dev/agent-blindfold)和[远程推理连接](https://github.com/zanex-dev/kiss-shot)都需另行接入。给编程助手使用的安装与验证说明见 [AGENTS.md](AGENTS.md)。

</details>

<a id="一键合规自证"></a>

## 检查安装与联动

只想检查安装时，在 `mystes` 目录运行前两条命令。`doctor` 打印 `"ok": true` 表示组件可以加载、数据目录齐备且本地检查通过。

后两条命令供修改接入方式或界面后复测。最后的单元测试会通过子进程单独启动四个组件，请先将它们安装到当前 Python 环境，或把四个组件的仓库根目录加入 `PYTHONPATH`。

```bash
python -B -m shinobu_suite init --home .suite-home
python -B -m shinobu_suite doctor --home .suite-home --json
python -B -W error::ResourceWarning smoke_quad_fusion.py
python -B -W error::ResourceWarning -m unittest discover -s tests -v
```

## 双许可分离声明

延续 [`jizaihou/docs/JRP_SPEC.md`](https://github.com/zanex-dev/jizaihou/blob/main/docs/JRP_SPEC.md) 的 **「规范开放、源码受控」** 双许可设计：

| 范围 | 对应文件 | 许可证 |
| :--- | :--- | :--- |
| **联合协议规范与配置/插槽模板** | `JOINT_PROTOCOL.md`、`JOINT_PROTOCOL_ZH.md`、`configs/*.json`、`frontend/manifest.json` 规范 | **[MIT](https://spdx.org/licenses/MIT.html)** — 复制或再分发本协议规范、模板及其实质部分时须保留版权与许可声明。Copyright (c) 2026 zanex-dev。 |
| **全仓其余文件** | `shinobu_suite/`、`quad_fusion.py`、`smoke_quad_fusion.py`、`suite_build.py`、`scripts/`、`tests/`、`frontend/` 中除 `manifest.json` 外的全部实现及其余文件 | **`PolyForm-Noncommercial-1.0.0`**（[`LICENSE`](LICENSE)）— 非商业用途按 Permitted Purpose 条款开放；超出 Permitted Purpose 的使用须事先取得作者书面授权。 |

> **底层微内核声明**：本仓库声明 `dependencies = []`。按需装配的各底层微内核（`shinobu-core`、`reiji-maigo`、`rasen-fuukin`、`jizaihou` 及可选外围仓）均各自受其仓库 `PolyForm-Noncommercial-1.0.0` 协议约束。

> **外部贡献**：欢迎通过 Issue 交流与反馈；在未事先签署允许 `zanex-dev` 进行商业双许可的书面贡献者授权协议前，本仓库暂不合并外部代码 PR，也不直接采纳通过 Issue、Discussion 或其他渠道提交的外部可版权代码/文档补丁（无书面协议时仅可基于事实性问题反馈独立实现）。
