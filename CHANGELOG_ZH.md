# 更新日志 (Changelog)

[English](./CHANGELOG.md) | **简体中文**

**`mystes`（`shinobu-suite` / 密斯提斯）** 的所有重要变更均记录于本文件。

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本 2.0.0 (SemVer)](https://semver.org/lang/zh-CN/)。

---

## [Unreleased]

### 新增与增强
- **白帽鸭子类型桥接扩展钩子（`quad_fusion.py`、`tests/test_extension_hook.py`）**：
  - 为 `open_quad_fusion(...)` 新增可选参数 `extension=None`，支持在 `kernel.attach_plugin(...)` 之前通过 `extension.wrap_bridge(name, bridge)` 对 `reiji_maigo`、`rasen_fuukin` 与 `jizaihou` 三桥进行无侵入包装。
  - 若任一桥包装抛异常或返回 `None`，自动记录日志并整组回退至原始桥；无论正常 `QuadFusionSession.close()` 还是宿主初始化失败清理，均保证幂等且异常隔离地调用 `extension.close()`。
  - 新增 `tests/test_extension_hook.py` 覆盖 5 组核心契约场景，保持零第三方与零外围硬依赖。
- **默认启用内置四主题伴侣前端与跨平台启动加固（`shinobu_suite/`、`scripts/`、`frontend/`）**：
  - `app`、`start` 及各平台启动脚本默认直接加载随仓四主题伴侣前端；加固 Windows/macOS/Linux 启动器、虚拟环境选择与 wheel 安装态的兄弟仓发现逻辑。

### 文档与元数据
- 对齐 PolyForm NC 1.0 + MIT 联合协议/模板双许可边界与 PEP 639 包元数据，并在双语 README 补充白话导读、一代噪音边界声明与 AI 阅读指引。

---

## [0.1.0] - 2026-12-07 — 四核合体总成、单写者守护进程与联合协议（`JP-1..JP-10`）

### 新增
- **四核进程内装配容器（`quad_fusion.py`）**：零依赖显式串联 `shinobu-core`、`reiji-maigo`、`rasen-fuukin` 与 `jizaihou`，零跨核硬导入、无第五中控数据库。
- **Mode A / Mode B 双所有权控制面（`shinobu_suite/`、`configs/`）**：提供独立 stdio MCP 配置模板（`configs/*.json`）、回环 `127.0.0.1` + `pid.lock` 单写者守护进程、只读 Bearer `GET /api/suite/pulse` 与洁净室 `doctor` 诊断。
- **外挂前端插槽（`JP-9`）与内置四套校色主题（`frontend/`）**：直接复用上游 `shinobu_core.ui.frontend_slot`，随仓交付 `moss-tactical`、`endfield-paper`、`monet-linen`、`phantom-crimson` 四套主题与 `/ui` 紧急控制台回退。
- **权威双语契约与自动化验证**：发布 `JOINT_PROTOCOL.md` / `JOINT_PROTOCOL_ZH.md`（`JP-1..JP-10`）、`JOINT_GUIDE.md` / `JOINT_GUIDE_ZH.md`、`AGENTS.md`、`smoke_quad_fusion.py` 与 GitHub Actions CI。
