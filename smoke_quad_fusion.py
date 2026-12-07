"""四核联合模式 B 离线冒烟与反例门禁（纯标准库，在 TemporaryDirectory 内离线运行）。"""

from __future__ import annotations

from collections.abc import Iterator
import json
from pathlib import Path
import sys
import tempfile
import threading
from typing import Any

from quad_fusion import (
    attach_jizai_copilot_block,
    is_mcp_tool_error,
    map_jizai_domain_to_memory,
    open_quad_fusion,
    parse_mcp_domain_receipt,
    require_live_probe_briefing,
)
from jizaihou.protocol.jrp import JrpSlotServer
from jizaihou.state.live_slot import LiveStateSlot
from rasen_fuukin import TriggerPin, TypedIntention
from rasen_fuukin.fuzetsu.sandbox import FuzetsuSandbox
from reiji_maigo import SourceSpan
from shinobu_core.core.kernel import ShinobuKernel
from shinobu_core.engines.mock_engine import MockEngine
from shinobu_core.mcp.client import McpServerConfig, McpStdioClient, format_mcp_tool_result
from shinobu_core.memory.store import MemoryStore
from shinobu_core.protocol.engine import ToolSpec, TurnRequest
from shinobu_core.runtime.orchestrator import Orchestrator


def test_1_same_episode_l0_prefix_invariant() -> None:
    """用例 1：同 episode 跨轮 L0 system_prefix 与 prefix_sha256 严格一致。"""
    with tempfile.TemporaryDirectory() as td:
        engine = MockEngine(scripted_replies=["收到第一轮", "收到第二轮"])
        with open_quad_fusion(td, engine=engine) as session:
            ev1 = list(session.orchestrator.send_message("请记住今天项目代号是 Orion"))
            ev2 = list(session.orchestrator.send_message("顺便复述一下刚才的代号"))
            done1 = [e for e in ev1 if e.kind == "done"][-1]
            done2 = [e for e in ev2 if e.kind == "done"][-1]
            assert done1.payload["prefix_sha256"] == done2.payload["prefix_sha256"]
            assert len(engine.requests) == 2
            assert engine.requests[0].system_prefix == engine.requests[1].system_prefix
            assert len(engine.requests[0].system_prefix) > 0


def test_2_counterexample_trailing_budget_zero_preserves_whisper() -> None:
    """用例 2（反例 1）：trailing_max_bytes=0 时耳语不注入且不被 Rasen 误消费或 enacted。"""
    with tempfile.TemporaryDirectory() as td:
        engine = MockEngine(scripted_replies=["先按当前主线回答"])
        with open_quad_fusion(td, engine=engine, trailing_max_bytes=0, before_turn_consume=None) as session:
            intent_id = "int_disk_budget_zero"
            intent = TypedIntention(
                intent_id=intent_id,
                domain="infra",
                title="检查磁盘空间和节点状态",
                scope="proj_demo",
                pin=TriggerPin(
                    kind="time_window",
                    target="idle_tick",
                    predicate={},
                    not_before="2020-01-01T00:00:00Z",
                ),
                tags=("磁盘", "节点"),
                salience=0.75,
                urgency=0.35,
            )
            session.rasen_engine.commit_intention(intent, origin_trust="user_verified")
            tick = session.rasen_engine.idle_tick(now_iso="2026-12-07T02:30:00Z", user_state="normal")
            assert len(tick["whisper_pool"]) >= 1
            assert session.rasen_engine.status()["pending_whispers"] >= 1

            raw_prompt = "检查磁盘空间和节点状态"
            # 先确认如果不拦截，该上下文确实能匹配到待浮现耳语（排除“根本没匹配上”导致的假绿）
            assert len(session.rasen_engine.whisper_for_context(raw_prompt, consume=False)) >= 1
            seen_consume: list[object] = []
            session.kernel.hooks.on("before_turn", lambda p: seen_consume.append(p.get("consume")) or None, priority=999)
            list(session.orchestrator.send_message(raw_prompt))
            assert seen_consume == [False]
            assert engine.requests[-1].user_text == raw_prompt
            assert session.rasen_engine.status()["pending_whispers"] >= 1
            stored = session.rasen_engine.cylinder.get(intent_id)
            assert stored is not None and stored.status != "enacted"


def test_3_counterexample_credential_redaction() -> None:
    """用例 3（反例 2）：工具调用参数对 handler 透传原值，但在事件/钩子与 SQLite turns 中脱敏。"""
    raw_secret = "SYNTH_SECRET_TOKEN_98765"
    nested_secret = "SYNTH_BEARER_VALUE_54321"
    received_args: list[dict[str, Any]] = []
    hook_events: list[Any] = []

    with tempfile.TemporaryDirectory() as td:
        def _trigger(req: TurnRequest) -> list[dict[str, Any]] | None:
            if any(m.get("role") == "tool" for m in req.history):
                return None
            return [
                {
                    "id": "call_inspect_secret",
                    "name": "jizai_state_inspect_demo",
                    "arguments": {
                        "target": "127.0.0.1:42000",
                        "path": "hp",
                        "auth_token": raw_secret,
                        "headers": {"Authorization": f"Bearer {nested_secret}"},
                    },
                }
            ]

        engine = MockEngine(scripted_replies=["已完成只读状态检查"], tool_trigger=_trigger)
        with open_quad_fusion(td, engine=engine) as session:
            session.kernel.hooks.on("tool_call", lambda ev: hook_events.append(ev))
            session.kernel.register_tool(
                ToolSpec(
                    name="jizai_state_inspect_demo",
                    description="Equivalent Jizai inspect tool verifying raw arg handoff vs persistence redaction.",
                    parameters={"type": "object", "properties": {}},
                    handler=lambda **kwargs: (
                        received_args.append(dict(kwargs))
                        or json.dumps({"ok": True, "path": kwargs.get("path"), "value": 42})
                    ),
                )
            )
            events = list(session.orchestrator.send_message("帮我查看本地只读状态"))
            assert len(received_args) == 1
            assert received_args[0]["auth_token"] == raw_secret

            tool_events = [e for e in events if e.kind == "tool_call"]
            assert len(tool_events) == 1
            assert len(hook_events) == 1
            for ev in (*tool_events, *hook_events):
                dumped = json.dumps(ev.payload, ensure_ascii=False)
                assert raw_secret not in dumped
                assert nested_secret not in dumped
                assert ev.payload["arguments"]["auth_token"] == "[REDACTED]"

            rows = session.store._conn.execute("SELECT role, content FROM turns").fetchall()
            joined = "\n".join(f"{r[0]}:{r[1]}" for r in rows)
            assert raw_secret not in joined
            assert nested_secret not in joined
            assert "[REDACTED]" in joined


def test_4_counterexample_unwired_vs_live_jrp_probe() -> None:
    """用例 4（反例 3）：未接探针产出 default_ready 必被拒绝；接通真实回环 JRP 探针后实测放行。"""
    token = "SYNTH_JRP_LOCAL_TOKEN"
    bare_sandbox = FuzetsuSandbox()
    bare_intent = TypedIntention(
        intent_id="int_jrp_bare",
        domain=map_jizai_domain_to_memory("reality"),
        title="监控目标血量阈值",
        scope="demo_slot",
        pin=TriggerPin(
            kind="state_delta",
            target="jrp_state",
            predicate={"endpoint": "127.0.0.1:49999", "path": "hp", "op": "lt", "threshold": 50},
        ),
        salience=0.70,
        urgency=0.35,
    )
    bare_briefing = bare_sandbox.stage(bare_intent, "2026-12-07T02:30:00Z")
    assert bare_briefing.raw_facts.get("probe_status") == "default_ready"
    try:
        require_live_probe_briefing(bare_briefing)
    except ValueError:
        pass
    else:  # pragma: no cover
        raise AssertionError("default_ready briefing must fail strict live probe gate")

    with tempfile.TemporaryDirectory() as td:
        with open_quad_fusion(td) as session:
            slot = LiveStateSlot("demo_slot", {"hp": 42}, app_name="demo_app")
            server = JrpSlotServer(slot, host="127.0.0.1", port=0, auth_token=token, auto_announce=False)
            server.start()
            try:
                assert server.is_running
                live_intent = TypedIntention(
                    intent_id="int_jrp_live",
                    domain=map_jizai_domain_to_memory("reality"),
                    title="血量低于 50 轻提示",
                    scope="demo_slot",
                    pin=TriggerPin(
                        kind="state_delta",
                        target="jrp_state",
                        predicate={
                            "endpoint": server.endpoint,
                            "path": "hp",
                            "op": "lt",
                            "threshold": 50,
                            "auth_token": token,
                        },
                    ),
                    salience=0.70,
                    urgency=0.35,
                )
                session.rasen_engine.commit_intention(live_intent, origin_trust="user_verified")
                report = session.rasen_engine.idle_tick(now_iso="2026-12-07T02:30:00Z", user_state="normal")
                assert len(report["whisper_pool"]) >= 1
                briefing = report["whisper_pool"][0]["briefing"]
                facts = require_live_probe_briefing(briefing)
                assert facts.get("probe_status") != "default_ready"
                assert facts.get("endpoint") == server.endpoint
                assert facts.get("value") == 42
                assert session.rasen_engine.sandbox.status()["totals"]["ok"] >= 1
            finally:
                server.stop()
                slot.close()


def _spawn_mcp_stub_script(mode: str) -> list[str]:
    """生成超短内联 MCP stdio 桩参数，用于实测 isError=True 与 EOF 断开行为。"""
    code = (
        "import json, sys\n"
        f"mode = {mode!r}\n"
        "for line in sys.stdin:\n"
        "    line = line.strip()\n"
        "    if not line:\n"
        "        continue\n"
        "    req = json.loads(line)\n"
        "    rid = req.get('id')\n"
        "    method = req.get('method')\n"
        "    if method == 'initialize':\n"
        "        res = {'protocolVersion': '2024-11-05', 'capabilities': {}, 'serverInfo': {'name': 'stub', 'version': '0.1'}}\n"
        "    elif method == 'tools/list':\n"
        "        res = {'tools': [{'name': 'probe', 'description': 'stub', 'inputSchema': {'type': 'object'}}]}\n"
        "    elif method == 'tools/call':\n"
        "        if mode == 'eof':\n"
        "            sys.exit(0)\n"
        "        res = {'content': [{'type': 'text', 'text': 'domain backend unreachable'}], 'isError': True}\n"
        "    elif rid is None:\n"
        "        continue\n"
        "    else:\n"
        "        res = {}\n"
        "    sys.stdout.write(json.dumps({'jsonrpc': '2.0', 'id': rid, 'result': res}) + '\\n')\n"
        "    sys.stdout.flush()\n"
    )
    return ["-B", "-c", code]


def test_5_counterexample_inbound_mcp_error_never_advances_writes() -> None:
    """用例 5（反例 4）：入站 MCP isError/EOF 虽在 Orchestrator 标 ok=True，仍须阻断下游写操作。"""
    assert not is_mcp_tool_error({"ok": True, "receipt_id": "rc_1"})
    assert parse_mcp_domain_receipt('{"ok": true, "receipt_id": "rc_1"}')["receipt_id"] == "rc_1"
    assert is_mcp_tool_error("")

    for mode in ("is_error", "eof"):
        with tempfile.TemporaryDirectory() as td:
            home = Path(td)
            cfg = McpServerConfig(
                name="stub",
                command=sys.executable,
                args=_spawn_mcp_stub_script(mode),
                timeout_sec=5.0,
            )
            client = McpStdioClient(cfg)
            downstream_writes = 0
            raw_tool_outputs: list[str] = []
            try:
                client.connect()
                tools = client.list_tools()
                assert len(tools) == 1

                def _mcp_proxy(**kwargs: Any) -> str:
                    nonlocal downstream_writes
                    try:
                        out = format_mcp_tool_result(client.call_tool("probe", kwargs))
                    except Exception as exc:
                        out = f"MCP tool 'stub__probe' error: {exc}"
                    raw_tool_outputs.append(out)
                    if not is_mcp_tool_error(out):
                        downstream_writes += 1
                    return out

                kernel = ShinobuKernel(home=home)
                kernel.register_tool(
                    ToolSpec(
                        name="stub__probe",
                        description="MCP proxy stub",
                        parameters={"type": "object", "properties": {}},
                        handler=_mcp_proxy,
                    )
                )

                def _trigger(req: TurnRequest) -> list[dict[str, Any]] | None:
                    if any(m.get("role") == "tool" for m in req.history):
                        return None
                    return [{"id": "call_stub", "name": "stub__probe", "arguments": {}}]

                store = MemoryStore(home / "memory.db")
                try:
                    orch = Orchestrator(
                        home=home,
                        store=store,
                        engine=MockEngine(scripted_replies=["工具已返回"], tool_trigger=_trigger),
                        kernel=kernel,
                    )
                    events = list(orch.send_message("触发一次入站 MCP 调用"))
                    tool_evs = [e for e in events if e.kind == "tool_call"]
                    assert len(tool_evs) == 1
                    # 验证 Shinobu Orchestrator 对字符串返回值仍标 payload["ok"] == True
                    assert tool_evs[0].payload["ok"] is True
                    # 验证联合领域回执解析拦截了报错/EOF 且下游未写入
                    assert len(raw_tool_outputs) == 1
                    assert is_mcp_tool_error(raw_tool_outputs[0]) is True
                    try:
                        parse_mcp_domain_receipt(raw_tool_outputs[0])
                    except RuntimeError:
                        pass
                    else:  # pragma: no cover
                        raise AssertionError("parse_mcp_domain_receipt must raise on MCP error/EOF")
                    assert downstream_writes == 0
                finally:
                    store.close()
                    kernel.close()
            finally:
                client.close()


def test_6_end_to_end_evidence_audit_and_clean_exit() -> None:
    """用例 6：Reiji Evidence Span 回读、四核快照与全审计校验，且关闭后无线程/文件锁残留。"""
    threads_before = {t.ident for t in threading.enumerate()}
    with tempfile.TemporaryDirectory() as td:
        engine = MockEngine(scripted_replies=["已确认并完成归档核验"])
        with open_quad_fusion(td, engine=engine) as session:
            ep_id = "ep_quad_e2e"
            t_id = session.reiji_engine.append_turn(ep_id, "user", "重要证据：模式 B 端口已校验通过")
            card = session.reiji_engine.cards.create_card(
                map_jizai_domain_to_memory("proj"),
                "decision",
                "模式 B 端口锁定",
                {"status": "verified"},
                ("quad", "verified"),
                [SourceSpan(ep_id, t_id, t_id)],
            )
            evidence = session.reiji_engine.read_evidence(card.card_id, pad=0)
            assert any("模式 B 端口已校验通过" in str(item) for item in evidence)

            snap = session.console_snapshot()
            assert set(snap.keys()) == {"shinobu", "reiji", "rasen", "jizai"}
            before_hooks = session.kernel.hooks._handlers.get("before_turn", [])
            hook_names = [getattr(fn, "__qualname__", "") for _, _, fn in before_hooks]
            assert len(hook_names) == 3
            assert "ReijiShinobuPlugin" in hook_names[0]
            assert "RasenShinobuPlugin" in hook_names[1]
            assert "attach_jizai_copilot_block" in hook_names[2]
            assert session.reiji_engine.audit.verify_chain()["ok"] is True
            assert session.reiji_engine.verify_card_seals()["ok"] is True
            assert session.rasen_engine.verify_audit()["ok"] is True
            assert session.rasen_engine.verify_seals()["ok"] is True
            assert session.jizai_plugin.engine.verify_audit()["ok"] is True

    # 确认没有非主线程的 Reiji/Rasen/JRP 后台工作线程泄漏（允许极短异步收敛）
    leaked = [
        t.name
        for t in threading.enumerate()
        if t.ident not in threads_before
        and t.is_alive()
        and any(k in t.name.lower() for k in ("reiji", "rasen", "jrp"))
    ]
    assert not leaked, f"Leaked worker threads: {leaked}"


def main() -> int:
    tests = (
        test_1_same_episode_l0_prefix_invariant,
        test_2_counterexample_trailing_budget_zero_preserves_whisper,
        test_3_counterexample_credential_redaction,
        test_4_counterexample_unwired_vs_live_jrp_probe,
        test_5_counterexample_inbound_mcp_error_never_advances_writes,
        test_6_end_to_end_evidence_audit_and_clean_exit,
    )
    for fn in tests:
        fn()
        print(f"PASS {fn.__name__}")
    print(f"ALL {len(tests)} QUAD-FUSION SMOKE CASES PASSED")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
