"""模式 B 超薄四核单次热装配与联合协议护栏辅助（纯 Python >=3.15 标准库）。"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
import json
import logging
from pathlib import Path
import re
from typing import Any


def _ensure_sibling_repos_on_path() -> None:
    """将四仓根目录加入 sys.path，并清除工作区根目录触发的空命名空间阴影。"""
    from shinobu_suite.discovery import ensure_sibling_repos_on_path
    ensure_sibling_repos_on_path(Path(__file__).resolve().parent)


_ensure_sibling_repos_on_path()

from jizaihou.bridges.rasen import JizaiRasenPlugin  # noqa: E402
from jizaihou.bridges.shinobu import JizaiShinobuPlugin  # noqa: E402
from rasen_fuukin.bridges.reiji import ReijiCardBridge  # noqa: E402
from rasen_fuukin.bridges.shinobu import RasenShinobuPlugin  # noqa: E402
from rasen_fuukin.engine import RasenEngine  # noqa: E402
from reiji_maigo.bridges.shinobu import ReijiShinobuPlugin  # noqa: E402
from reiji_maigo.engine import ReijiMemoryEngine  # noqa: E402
from shinobu_core.core.kernel import ShinobuKernel  # noqa: E402
from shinobu_core.engines.mock_engine import MockEngine  # noqa: E402
from shinobu_core.memory.store import MemoryStore  # noqa: E402
from shinobu_core.runtime.orchestrator import Orchestrator  # noqa: E402

_MCP_ERROR_PREFIX_RE = re.compile(r"^(?:mcp tool(?:\s+'[^']+')?\s+error:|error:)", re.IGNORECASE)
_PROBE_FAILURE_STATUSES = frozenset(
    {"default_ready", "timeout", "error", "busy", "circuit_open", "invalid_result", "cancelled", "closed"}
)
_JIZAI_TO_MEMORY_DOMAIN: dict[str, str] = {
    "proj": "proj",
    "infra": "infra",
    "research": "research",
    "companion": "companion",
    "life": "life",
    "reality": "infra",
    "cdp": "infra",
    "process": "infra",
    "window": "infra",
    "memory_slot": "infra",
    "signal": "infra",
}


def map_jizai_domain_to_memory(domain: str) -> str:
    """将 Jizai 内部动作/观察域映射为 Reiji/Rasen 5 个锁定记忆域之一。"""
    key = str(domain or "").strip().lower()
    return _JIZAI_TO_MEMORY_DOMAIN.get(key, "proj")


def extract_mcp_error(result: Any) -> str | None:
    """从入站 MCP 工具返回中提取错误描述；正常回执返回 None。"""
    if isinstance(result, Mapping):
        if result.get("isError") is True or result.get("ok") is False or bool(result.get("error")):
            err = result.get("error") or result.get("message") or result.get("text")
            if isinstance(err, str) and err.strip():
                return err.strip()
            return json.dumps(dict(result), ensure_ascii=False, sort_keys=True, default=str)
        return None
    if isinstance(result, str):
        stripped = result.strip()
        if not stripped:
            return "empty MCP tool result"
        if _MCP_ERROR_PREFIX_RE.match(stripped):
            return stripped
        if stripped.startswith("{") and stripped.endswith("}"):
            try:
                parsed = json.loads(stripped)
            except json.JSONDecodeError:
                return None
            if isinstance(parsed, Mapping):
                return extract_mcp_error(parsed)
    return None


def is_mcp_tool_error(result: Any) -> bool:
    """判断入站 MCP 工具返回值是否包含错误（避免 Orchestrator tool_call.ok=True 掩盖错误）。"""
    return extract_mcp_error(result) is not None


def parse_mcp_domain_receipt(result: Any) -> dict[str, Any]:
    """校验并解析入站 MCP 领域回执；若携带错误或格式非法则抛出 RuntimeError。"""
    err = extract_mcp_error(result)
    if err is not None:
        raise RuntimeError(f"MCP domain receipt failed: {err}")
    if isinstance(result, Mapping):
        return dict(result)
    if isinstance(result, str):
        try:
            parsed = json.loads(result)
        except json.JSONDecodeError as exc:
            raise RuntimeError(f"MCP domain receipt is not JSON object: {exc}") from exc
        if isinstance(parsed, Mapping):
            err = extract_mcp_error(parsed)
            if err is not None:
                raise RuntimeError(f"MCP domain receipt failed: {err}")
            return dict(parsed)
    raise RuntimeError(f"Unsupported MCP domain receipt type: {type(result).__name__}")


def require_live_probe_briefing(briefing: Any) -> dict[str, Any]:
    """校验 Rasen 预演简报必须来自真实探针实测，拒绝 default_ready 假绿与故障状态。"""
    has_delta = briefing.get("has_delta") if isinstance(briefing, Mapping) else getattr(briefing, "has_delta", None)
    if has_delta is not True:
        raise ValueError(f"Briefing lacks verified delta: has_delta={has_delta!r}")
    raw_facts = briefing.get("raw_facts") if isinstance(briefing, Mapping) else getattr(briefing, "raw_facts", None)
    if not isinstance(raw_facts, Mapping):
        raise ValueError("Briefing raw_facts must be a mapping")
    probe_status = str(raw_facts.get("probe_status") or "").strip().lower()
    if probe_status in _PROBE_FAILURE_STATUSES:
        raise ValueError(f"Probe did not produce live verified reading: probe_status={probe_status!r}")
    if raw_facts.get("error"):
        raise ValueError(f"Probe reported error: {raw_facts.get('error')!r}")
    return dict(raw_facts)


def attach_jizai_copilot_block(
    kernel: ShinobuKernel,
    jizai_plugin: JizaiShinobuPlugin,
    *,
    priority: int = 110,
    paths: Sequence[str] = (),
    max_slots: int = 3,
) -> Callable[[], bool]:
    """显式将 Jizai 只读驾驶舱快照挂入 before_turn，确保 Reiji > Rasen > Jizai 注入顺序。"""
    def _on_before_turn(payload: Any = None, **kwargs: Any) -> dict[str, Any]:
        data = payload if isinstance(payload, Mapping) else kwargs
        raw_messages = data.get("messages")
        if not isinstance(raw_messages, Sequence) or isinstance(raw_messages, (str, bytes)):
            return {"ok": True, "injected": False}
        updated = jizai_plugin.inject_trailing_copilot_context(raw_messages, paths=paths, max_slots=max_slots)
        if len(updated) <= len(raw_messages):
            return {"ok": True, "injected": False}
        return {"ok": True, "injected": True, "messages": updated, "whisper_message": updated[-1]}

    return kernel.hooks.on("before_turn", _on_before_turn, priority=priority)


@dataclass(slots=True)
class QuadFusionSession:
    """模式 B 单次热装配会话句柄，负责托管四核实例与严格逆序资源回收。"""

    root_home: Path
    kernel: ShinobuKernel
    store: MemoryStore
    orchestrator: Orchestrator
    reiji_engine: ReijiMemoryEngine
    reiji_plugin: ReijiShinobuPlugin
    card_bridge: ReijiCardBridge
    rasen_engine: RasenEngine
    rasen_plugin: RasenShinobuPlugin
    jizai_plugin: JizaiShinobuPlugin
    jizai_rasen_plugin: JizaiRasenPlugin
    _copilot_unsub: Callable[[], bool]
    _extension_close: Callable[[], None] | None = field(default=None, repr=False)
    _closed: bool = field(default=False, init=False)

    def console_snapshot(self) -> dict[str, Any]:
        """汇总四核运行态与审计摘要，供宿主诊断面板只读查看。"""
        return {
            "shinobu": {"episode_id": self.orchestrator.active_prefix.episode_id if self.orchestrator.active_prefix else None},
            "reiji": self.reiji_engine.status(),
            "rasen": self.rasen_engine.status(),
            "jizai": self.jizai_plugin.console_snapshot(),
        }

    def __enter__(self) -> QuadFusionSession:
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()

    def close(self) -> None:
        """按与构造严格相反的顺序幂等关闭句柄，避免连接泄漏与 ResourceWarning。"""
        if self._closed:
            return
        self._closed = True
        first_err: Exception | None = None
        for step in (
            self._extension_close,
            self._copilot_unsub,
            self.store.close,
            self.kernel.close,
            self.rasen_engine.close,
            self.card_bridge.close,
            self.reiji_engine.close,
        ):
            if step is None:
                continue
            try:
                step()
            except Exception as exc:  # pragma: no cover - 逆序清理保证其余资源继续释放
                if first_err is None:
                    first_err = exc
        if first_err is not None:
            raise first_err


def open_quad_fusion(
    root_home: Path | str,
    *,
    engine: Any = None,
    trailing_max_bytes: int | None = 4096,
    before_turn_consume: bool | None = False,
    read_only: bool = False,
    include_v2: bool = False,
    jizai_priority: int = 110,
    history_limit: int = 50,
    extension: Any = None,
) -> QuadFusionSession:
    """关闭自动插件发现，按唯一所有权显式完成四核单次热装配。"""
    base = Path(root_home)
    shinobu_home, reiji_home, rasen_home, jizai_home = (
        base / "shinobu",
        base / "reiji_maigo",
        base / "rasen_fuukin",
        base / "jizaihou",
    )
    for d in (shinobu_home, reiji_home, rasen_home, jizai_home):
        d.mkdir(parents=True, exist_ok=True)

    cleanup_steps: list[Callable[[], Any]] = []
    try:
        reiji_engine = ReijiMemoryEngine(home=reiji_home, load_plugins=False, read_only=read_only)
        cleanup_steps.append(reiji_engine.close)
        reiji_plugin = ReijiShinobuPlugin(
            home=reiji_home, engine=reiji_engine, async_scribe=False, load_plugins=False, read_only=read_only
        )
        card_bridge = ReijiCardBridge(engine=reiji_engine, load_plugins=False)
        cleanup_steps.append(card_bridge.close)
        rasen_engine = RasenEngine(home=rasen_home, card_bridge=card_bridge, load_plugins=False)
        cleanup_steps.append(rasen_engine.close)
        rasen_plugin = RasenShinobuPlugin(
            home=rasen_home,
            engine=rasen_engine,
            card_bridge=card_bridge,
            load_plugins=False,
            include_v2=include_v2,
            async_ingest=False,
        )
        jizai_plugin = JizaiShinobuPlugin(home=jizai_home, read_only=read_only)
        jizai_rasen_plugin = JizaiRasenPlugin(engine=jizai_plugin.engine)
        jizai_rasen_plugin.attach(rasen_engine.sandbox)

        kernel = ShinobuKernel(home=shinobu_home)
        cleanup_steps.append(kernel.close)
        bridges = {"reiji_maigo": reiji_plugin, "rasen_fuukin": rasen_plugin, "jizaihou": jizai_plugin}
        extension_close = None
        if extension is not None:
            def extension_close() -> None:
                try:
                    close = getattr(extension, "close", None)
                    if close is not None:
                        close()
                except Exception:
                    logging.getLogger(__name__).exception("Bridge extension close failed")

            cleanup_steps.append(extension_close)
            try:
                # Prepare the entire set before registering any callbacks.
                wrapped = {name: extension.wrap_bridge(name, bridge) for name, bridge in bridges.items()}
                if any(bridge is None for bridge in wrapped.values()):
                    raise TypeError("wrap_bridge must return a bridge")
                bridges = wrapped
            except Exception:
                logging.getLogger(__name__).exception("Bridge extension failed, using original bridges")
        for name, bridge in bridges.items():
            kernel.attach_plugin(name, bridge)
        copilot_unsub = attach_jizai_copilot_block(kernel, jizai_plugin, priority=jizai_priority)
        cleanup_steps.append(copilot_unsub)

        store = MemoryStore(shinobu_home / "memory.db")
        cleanup_steps.append(store.close)
        orchestrator = Orchestrator(
            home=shinobu_home,
            store=store,
            engine=engine if engine is not None else MockEngine(),
            kernel=kernel,
            history_limit=history_limit,
            trailing_max_bytes=trailing_max_bytes,
            before_turn_consume=before_turn_consume,
        )
    except Exception:
        for step in reversed(cleanup_steps):
            try:
                step()
            except Exception:
                pass
        raise

    return QuadFusionSession(
        root_home=base,
        kernel=kernel,
        store=store,
        orchestrator=orchestrator,
        reiji_engine=reiji_engine,
        reiji_plugin=reiji_plugin,
        card_bridge=card_bridge,
        rasen_engine=rasen_engine,
        rasen_plugin=rasen_plugin,
        jizai_plugin=jizai_plugin,
        jizai_rasen_plugin=jizai_rasen_plugin,
        _copilot_unsub=copilot_unsub,
        _extension_close=extension_close,
    )
