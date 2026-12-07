"""Minimal extensions to the original Shinobu HTTP daemon."""

from pathlib import Path
from urllib.parse import urlsplit

import quad_fusion  # Also enables the existing sibling-repository fallback.
from shinobu_core.ui.frontend_slot import (
    select_frontend as _core_select_frontend,
    static_file,
)
from shinobu_core.server.daemon import DaemonServer, _DaemonRequestHandler


DEFAULT_FRONTEND_DIR = Path(__file__).resolve().parents[1] / 'frontend'


def select_frontend(explicit=None):
    return _core_select_frontend(explicit, manifest_dir=DEFAULT_FRONTEND_DIR)


def pulse(session, frontend):
    # Read per-kernel counters directly without calling jizai_plugin.console_snapshot(),
    # because JizaiEngine.status() invokes slot_discovery.list_active() which unlinks stale files.
    reiji = session.reiji_engine.status()
    rasen = session.rasen_engine.status()
    reiji_audit = session.reiji_engine.audit.verify_chain()
    jizai_eng = session.jizai_plugin.engine
    with jizai_eng._target_lock:
        jizai_targets = len(jizai_eng.targets)
    jizai_skills = jizai_eng.compiler.list_skills()
    jizai_audit = jizai_eng.verify_audit()
    return {
        'frontend': frontend['mode'],
        'active_episode_id': session.orchestrator.active_episode_id,
        'cores': {
            'shinobu': {'counts': {'tools': len(session.kernel.tools),
                                   'plugins': len(session.kernel.plugins)},
                        'health': {'open': not session._closed}},
            'reiji': {'counts': reiji['counts'],
                      'health': {'audit_ok': bool(reiji_audit['ok'])}},
            'rasen': {'counts': {'intentions': rasen['intentions_total'],
                                 'pending_whispers': rasen['pending_whispers']},
                      'health': {'audit_ok': bool(rasen['audit']['ok']),
                                 'seals_ok': bool(rasen['seals']['ok'])}},
            'jizai': {'counts': {
                          'skills_total': len(jizai_skills),
                          'skills_active': sum(1 for s in jizai_skills if not jizai_eng.compiler.is_suspended(s.skill_id)),
                          'targets': jizai_targets,
                          'audit_entries': int(jizai_audit.get('entries', 0)),
                      },
                      'health': {'audit_ok': bool(jizai_audit.get('ok', False))}},
        },
    }


class SuiteHandler(_DaemonRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path.rstrip('/') or '/'
        if path == '/api/suite/pulse':
            if self._check_auth():
                with self._ctx.chat_lock:
                    self._send_json(200, pulse(self._ctx.session, self._ctx.frontend))
            return
        super().do_GET()

    def do_POST(self):
        if urlsplit(self.path).path == '/api/suite/stop':
            if self._check_auth():
                self._send_json(200, {'stopping': True})
                self._ctx.stop_event.set()
            return
        super().do_POST()


class SuiteDaemon(DaemonServer):
    def __init__(self, *args, **kwargs):
        kwargs.setdefault('handler_cls', SuiteHandler)
        kwargs.setdefault('daemon_threads', False)
        kwargs.setdefault('frontend_manifest_dir', DEFAULT_FRONTEND_DIR)
        super().__init__(*args, **kwargs)
