"""Mode B extension boundaries with isolated homes."""

from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import quad_fusion


class ExtensionHookTests(unittest.TestCase):
    def test_omitted_and_none_attach_originals(self):
        for options in ({}, {"extension": None}):
            with self.subTest(options=options), TemporaryDirectory() as home:
                with quad_fusion.open_quad_fusion(home, **options) as session:
                    self.assertIs(session.kernel.plugins["reiji_maigo"], session.reiji_plugin)
                    self.assertIs(session.kernel.plugins["rasen_fuukin"], session.rasen_plugin)
                    self.assertIs(session.kernel.plugins["jizaihou"], session.jizai_plugin)

    def test_wrap_precedes_attach_and_close_is_idempotent(self):
        seen = {}
        closed = Mock()

        def wrap(name, bridge):
            seen[name] = SimpleNamespace(register_hooks=bridge.register_hooks, close=bridge.close)
            return seen[name]

        extension = SimpleNamespace(wrap_bridge=wrap, close=closed)
        with TemporaryDirectory() as home:
            with quad_fusion.open_quad_fusion(home, extension=extension) as session:
                self.assertEqual(seen, session.kernel.plugins)
                self.assertIsNot(seen["reiji_maigo"], session.reiji_plugin)
                self.assertEqual(list(seen), ["reiji_maigo", "rasen_fuukin", "jizaihou"])
                closed.assert_not_called()
            session.close()
            closed.assert_called_once_with()

    def test_bad_close_is_logged_and_isolated(self):
        extension = SimpleNamespace(wrap_bridge=lambda name, bridge: bridge,
                                    close=Mock(side_effect=ValueError("close failed")))
        with TemporaryDirectory() as home, self.assertLogs("quad_fusion", "ERROR"):
            with quad_fusion.open_quad_fusion(home, extension=extension):
                extension.close.assert_not_called()
            extension.close.assert_called_once_with()

    def test_failed_wrap_keeps_all_originals(self):
        def wrap(name, bridge):
            if name == "rasen_fuukin":
                raise ValueError("initialization failed")
            return object()

        with TemporaryDirectory() as home, self.assertLogs("quad_fusion", "ERROR"):
            with quad_fusion.open_quad_fusion(home, extension=SimpleNamespace(wrap_bridge=wrap)) as session:
                self.assertIs(session.kernel.plugins["reiji_maigo"], session.reiji_plugin)
                self.assertIs(session.kernel.plugins["rasen_fuukin"], session.rasen_plugin)
                self.assertEqual(list(session.orchestrator.send_message("test"))[-1].kind, "done")

    def test_host_initialization_failure_also_closes_extension(self):
        extension = SimpleNamespace(wrap_bridge=lambda name, bridge: bridge, close=Mock())
        with TemporaryDirectory() as home, patch.object(quad_fusion, "Orchestrator", side_effect=ValueError("host")):
            with self.assertRaisesRegex(ValueError, "host"):
                quad_fusion.open_quad_fusion(home, extension=extension)
            extension.close.assert_called_once_with()
