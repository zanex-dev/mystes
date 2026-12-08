# 密斯提斯（Mystes）3 分钟傻瓜装机指南

<p align="center">
  <a href="JOINT_GUIDE.md">English</a> · <strong>简体中文</strong> · <a href="AGENTS.md">🤖 丢给 AI 自动装（AGENTS.md）</a> · <a href="README_ZH.md">README</a> · <a href="JOINT_PROTOCOL_ZH.md">硬核协议 (JP-1..10)</a>
</p>

> **懒人捷径**：不想自己敲命令？把本仓库的 [`AGENTS.md`](AGENTS.md)（或直接贴 GitHub 仓库地址）发给你的 AI 编程助手（Claude Code / Codex / Antigravity / Cursor），说一句 **「按 `AGENTS.md` 帮我把 Mystes 装好并跑通自检」** 即可。

---

## 1. 先用人话认识这套盒子

**Mystes（密斯提斯，包名 `shinobu-suite`）** 不是第五个重型框架，它只是一个**零第三方依赖的傻瓜装配箱**，帮你把四个各管一摊的 Python 3.15+ 微内核拼成一个完整体：

| 组件 | 一句话干嘛的 | 仓库 |
| :--- | :--- | :--- |
| **Shinobu** | 大脑本体、对话与本地 Web 服务 | [`zanex-dev/shinobu`](https://github.com/zanex-dev/shinobu) |
| **零时迷子（Reiji-Maigo）** | 长期记忆与双时态记忆卡片 | [`zanex-dev/reiji-maigo`](https://github.com/zanex-dev/reiji-maigo) |
| **螺旋风琴（Rasen-Fuukin）** | 前瞻备忘、条件提醒与只读预演 | [`zanex-dev/rasen-fuukin`](https://github.com/zanex-dev/rasen-fuukin) |
| **自在法（Jizaihou）** | 受控动手干活与桌面软件桥接 | [`zanex-dev/jizaihou`](https://github.com/zanex-dev/jizaihou) |

---

## 2. 二选一：你打算怎么用？

| 你的目标 | 选哪条路 | 一句话区别 |
| :--- | :---: | :--- |
| 我想跑一个**本地忍野忍伴侣**，或挂载自己的**自定义网页前端** | **本地伴侣模式（Mode B）** | 一键起一个本地后台，四核在同进程里直接合体，最省事 |
| 我只想在 **Claude Code / Cursor / Antigravity** 里把四核当 MCP 工具用 | **MCP 工具箱模式（Mode A）** | 复制一份现成 JSON 配置贴进你的客户端，各核按需独立拉起 |

> **两条保命红线（记住这两句就不会踩坑）**：
> 1. **同一个数据目录，Mode A 和 Mode B 只能二选一**——别让两边同时写同一份数据库。
> 2. 如果让 Shinobu 自己去连其余三核，用 [`configs/shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json)，**绝不要把 `shinobu` 自己填进去**（否则会自己调自己套娃卡死）。

---

## 3. 3 步跑起来：本地伴侣模式（Mode B，推荐新手）

### 前置确认
确认本机 Python 版本为 **`3.15` 或更高**：

```powershell
python --version
```

### 第 1 步：把 5 个仓库放进同一个空文件夹
只要 4 个内核和 `mystes` 放在同一级目录下，Mystes 会自动识别它们，**无需给四个内核装任何第三方包**：

```powershell
mkdir mystes-workspace
cd mystes-workspace

git clone https://github.com/zanex-dev/shinobu
git clone https://github.com/zanex-dev/reiji-maigo
git clone https://github.com/zanex-dev/rasen-fuukin
git clone https://github.com/zanex-dev/jizaihou
git clone https://github.com/zanex-dev/mystes
```

放好后目录长这样（本地开发者若目录叫 `shinobu-public` 同样自动兼容）：

```text
mystes-workspace/
├── shinobu/        # 或 shinobu-public/
├── reiji-maigo/
├── rasen-fuukin/
├── jizaihou/
└── mystes/         # ← 下面命令都在这里面执行
```

### 第 2 步：零依赖安装并初始化数据目录

**Windows（PowerShell 一键脚本）：**

```powershell
cd mystes
.\scripts\install.ps1
```

**macOS / Linux：**

```bash
cd mystes
./scripts/install.sh
```

> 两端安装脚本均要求 Python 3.15+ 和 pip，优先仓内及已激活的虚拟环境，固定使用 `--no-deps --no-build-isolation` 安装，并初始化 Git 已忽略的 `.suite-home/`；可用 `-SuiteHome` / `--home` 改目录。Windows 传 `-Port` / `-FrontendDir` 时联动 `app.ps1`，只有 `-Foreground` 才联动 `start.ps1 -Foreground`；macOS/Linux 用 `./scripts/install.sh --start --port 0` 安装后联动 `app.sh`。非 editable 安装也可经 cwd 或 `MYSTES_WORKSPACE` 发现同级核仓，缺核时由 `doctor` 给出诊断。

### 第 3 步：体检 → 一键打开应用 → 关机

```powershell
# 1. 体检：看到 "ok": true 且四核都是 "importable": true 就成功了
python -B -m shinobu_suite doctor --home ./.suite-home --json

# 2. 自动初始化、按需启动或复用后台，并打开应用窗口
python -B -m shinobu_suite app --home ./.suite-home

# 3. 随时查状态或优雅停机
python -B -m shinobu_suite status --home ./.suite-home --json
python -B -m shinobu_suite stop --home ./.suite-home --json
```

**Windows：**双击 `scripts/Mystes.cmd` 打开，双击 `scripts/Stop-Mystes.cmd` 停机；PowerShell 可直接运行 `.\scripts\app.ps1`，加 `-CreateShortcut` 创建指向 CMD 入口的桌面快捷方式，保留错误可见性。**macOS / Linux：**运行 `./scripts/app.sh`，用 `./scripts/app.sh --stop` 停机。

优先使用已安装的 Edge/Chrome/Brave 应用窗口（Linux 也支持 Chromium），找不到则自动打开默认浏览器，并**默认直接加载随包新版四主题伴侣前端（`frontend/`）**——这就是日常正常使用应该拉起的界面。

`app`、无头 `start` 和全部脚本均默认提供新版 `frontend/`。`--browser` 打开普通标签页，`--no-open` 只启动后台，`--frontend-dir <DIR>` 显式挂载其他界面。已有后台要换端口或前端时，先停机再打开；关闭窗口后后台仍运行，请用停机入口退出。凭据留在本机 `.suite-home/shinobu/runtime/endpoint.json`，启动输出不包含 token。

### 想要系统托盘 / 全局快捷键 / Tauri 或 pywebview 独立桌面壳？直接把这段发给 AI

```text
请为 Mystes（shinobu-suite）建立独立桌面壳项目，提供系统托盘和全局快捷键，按需选择 Tauri 或 pywebview。先读 AGENTS.md、JOINT_PROTOCOL.md JP-9 和上游 Shinobu 的 FRONTEND_PROTOCOL.md。不要修改任何上游微内核，也不要给 Mystes 加依赖；壳的依赖放在独立项目。已有后台就复用，否则用独立 --home 启动 shinobu-suite 并记录自己启动的 PID。从 <home>/shinobu/runtime/endpoint.json 读取实际端口和 token，校验 PID 匹配且 host 为 127.0.0.1，只通过本地窗口 URL 的 #token= 传入经过 URL 编码的 token，立即转入 sessionStorage 并清除敏感片段，禁止记录日志或持久化 token。保留 Bearer HTTP/SSE、--frontend-dir 插槽和 /ui 急救入口。退出时只优雅停止本壳亲自启动且 PID 仍匹配的后台，不得停止复用的后台。
```

---

## 4. 3 步跑起来：MCP 工具箱模式（Mode A）

如果你平时就在 Claude Code / Cursor / Antigravity 等 MCP 客户端里干活：

### 第 1 步：把 4 个内核装成命令行入口（零第三方依赖）
在 `mystes-workspace/` 目录下执行：

```powershell
python -B -m pip install --no-deps --no-build-isolation -e ./shinobu -e ./reiji-maigo -e ./rasen-fuukin -e ./jizaihou
```

装完后终端里就有了 `shinobu`、`reiji`、`rasen`、`jizai` 四个命令。

### 第 2 步：挑一份现成的 JSON 模板

| 模板文件 | 适合谁 | 说明 |
| :--- | :--- | :--- |
| [`configs/mcp_client_readonly.json`](configs/mcp_client_readonly.json) | 第一次尝鲜 / 只读围观 | 只开 `reiji --read-only` + `jizai --read-only`，最安全 |
| [`configs/mcp_client_full.json`](configs/mcp_client_full.json) | 满血四服全开 | 四个核全部接入（含 `SHINOBU_DISABLE_PLUGINS=1` 防重复挂插件） |
| [`configs/shinobu_inbound_mcp.json`](configs/shinobu_inbound_mcp.json) | 让 Shinobu 主动调用另三核 | 复制到 `<SHINOBU_HOME>/mcp_servers.json`（已排除 `shinobu` 自身） |

### 第 3 步：替换路径占位符并贴进客户端
把模板里的 `<SHINOBU_HOME>`、`<REIJI_MAIGO_HOME>`、`<RASEN_FUUKIN_HOME>`、`<JIZAIHOU_HOME>` 替换为你自己指定的**独立空目录**（不要指向正在跑 Mode B 的 `.suite-home`），然后粘贴进你的 MCP 客户端配置并重启客户端即可。

> **小提醒**：使用 `mcp_client_full.json` 时，`shinobu mcp-serve` 需要先在后台运行 `shinobu serve --home <SHINOBU_HOME>`。

---

## 5. 30 秒换皮肤：挂载自定义前端（`JP-9` 插槽）

现在单装 **Shinobu** 和四核合体 **Mystes** 共用同一套原生换壳机制：**一套兼容前端，两边通用，不用改内核代码**。找到直接装着 `index.html` 的文件夹（常叫 `dist`），让后台打开它，不要双击网页文件。下面三种零代码方式任选一种：

1. **这次先试一下**：启动时带上 `--frontend-dir`，不需要清单文件。

```powershell
python -B -m shinobu_suite start --home ./.suite-home --port 18790 --frontend-dir /path/to/my-frontend --json
```

2. **这个终端以后都用它**：设置环境变量，也不需要清单文件。

```powershell
$env:SHINOBU_FRONTEND_DIR = '/path/to/my-frontend'
python -B -m shinobu_suite start --home ./.suite-home --port 18790 --json
```

3. **使用随包前端**：本仓 `frontend/` 已通过 [`frontend/manifest.json`](frontend/manifest.json) 的 `"active": true` 默认启用，正常启动即可。单装 Shinobu 的默认文件夹在 `<SHINOBU_HOME>/frontend/`，使用其中的 `manifest.json`；命令行参数和环境变量两边通用。

优先级是 **参数 > 环境变量 > 默认清单 > 内建页面**。换目录前先执行 `python -B -m shinobu_suite stop --home ./.suite-home --json`，再重新启动。入口缺失/不安全，或默认清单缺失、损坏、未开启时，都会自动回到内建页面。随时访问 **[http://127.0.0.1:18790/ui](http://127.0.0.1:18790/ui)** 就能秒回内置保底界面（改过端口就用实际端口）。

把下面这句话直接复制给任意 AI 编程助手，替换方括号里的愿望：

> 请先读上游 Shinobu 的 FRONTEND_PROTOCOL_ZH.md 和 Mystes 的 JOINT_PROTOCOL_ZH.md 第 JP-9 节，按[我想要的外观]在独立前端目录换壳或二改，保留鉴权、令牌清洗、SSE 与双通道取消，兼容单核脉搏 404 和可选服务 503 降级，不动冻结 L0 与后端记忆，不堆监控面板，并实测挂载和 /ui 保底入口。

自己看上游[30 秒换壳指南](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_GUIDE_ZH.md)，或让 AI 读完整[前端 Harness 协议](https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md)；四核增量见 [JP-9](JOINT_PROTOCOL_ZH.md#jp-9-外置前端插槽协议)。可选四核心跳 `GET /api/suite/pulse` 使用 `.suite-home/shinobu/runtime/endpoint.json` 中的令牌进行 Bearer 鉴权、只读零写入；兼容前端在单核返回 `404` 时自动隐藏它即可。

---

## 6. 可选外围拼装（想要再加，不装也能跑满）

Mystes 本体零强绑以下仓库，需要时按各自说明独立叠加即可：

| 外围仓 | 干嘛的 | 套在哪一层 |
| :--- | :--- | :--- |
| [`zanex-dev/acerola-orion`](https://github.com/zanex-dev/acerola-orion) | 统一观测星盘、Token 账本与孤儿进程守卫 | 旁路只读观测 |
| [`zanex-dev/agent-blindfold`](https://github.com/zanex-dev/agent-blindfold) | 媒体隐私物理防火墙（代号：刃下心） | Agent 工具调用入口前（`PreToolUse`） |
| [`zanex-dev/kiss-shot`](https://github.com/zanex-dev/kiss-shot) | 云端 GPU 端到端 `AES-256-GCM` 密文推理桥 | 向外模型推理出口 |

---

## 7. 傻瓜急救箱（按报错找解药）

| 看到的现象 | 原因 | 怎么修 |
| :--- | :--- | :--- |
| `doctor` 里某个核显示 `"importable": false` | 没克隆全 4 个同级仓，或没装进当前 Python 环境 | 确认 4 个文件夹和 `mystes` 在同一级，且用的是同一个 Python 3.15 |
| 启动报 `single-writer PID lock already exists` | 后台已经跑着一个，或上次异常断电留下旧锁 | 先跑一次 `python -B -m shinobu_suite stop --home ./.suite-home --json` 优雅停机/清旧锁，再 `start` |
| 报 `database is locked` | Mode A 的 MCP 客户端和 Mode B 的守护进程指向了同一个目录 | 给 Mode A 和 Mode B 分别换不同的数据目录 |
| 自定义前端回退内建页面，或静态资源 `403` | `index.html` 缺失/不安全、资源路径越界，或默认清单未开启/损坏 | 检查 `doctor --json` 的 `frontend.reason`，确保资源均在所选目录内部；参数/环境变量来源无需激活清单 |
| `doctor` 返回 `"pollution": [...]` | 仓库目录里放进了临时脏文件或敏感本机路径 | 删除或移走列出的文件，再复跑 `doctor`；详细合规测试见 [`README_ZH.md`](README_ZH.md#一键合规自证) |
