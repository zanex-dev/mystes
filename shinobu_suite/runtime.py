"""Minimal extensions to the original Shinobu HTTP daemon."""

import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json

import quad_fusion  # Also enables the existing sibling-repository fallback.
from shinobu_core.server.daemon import DaemonServer, _DaemonRequestHandler


def static_file(directory, request_path):
    parsed = urlsplit(request_path)
    path = unquote(parsed.path)
    if (parsed.scheme or parsed.netloc or not path.startswith('/') or path.startswith('//')
            or any(segment == '..' for segment in path.split('/'))
            or any(char in path for char in ('\\', ':', '\x00', '%'))):
        return None
    target = (directory / (path.lstrip('/') or 'index.html')).resolve()
    if not target.is_relative_to(directory) or not target.is_file():
        return None
    return target


def select_frontend(explicit=None):
    directory = explicit or os.environ.get('SHINOBU_FRONTEND_DIR')
    source = 'argument' if explicit else 'environment'
    if not directory:
        source = 'manifest'
        directory = Path(__file__).resolve().parents[1] / 'frontend'
        manifest = directory / 'manifest.json'
        if not manifest.is_file() or json.loads(manifest.read_text(encoding='utf-8')).get('active') is not True:
            return {'mode': 'builtin', 'reason': 'external frontend inactive', 'directory': None}
    directory = Path(directory).expanduser().resolve()
    valid = static_file(directory, '/') is not None
    return {'mode': 'external' if valid else 'builtin', 'source': source,
            'directory': str(directory), 'reason': None if valid else 'missing safe index.html'}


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
        reserved = (path.startswith(('/api/', '/v1/')) or path in
                    ('/health', '/state', '/events', '/chat', '/sleep', '/mcp', '/ui', '/v1'))
        if self._ctx.frontend['mode'] == 'external' and not reserved:
            target = static_file(Path(self._ctx.frontend['directory']), self.path)
            if target is None:
                self._send_json(403, {'error': 'unsafe_or_missing_static_file'})
            else:
                self._send_bytes(200, target.read_bytes(),
                                 mimetypes.guess_type(target.name)[0] or 'application/octet-stream')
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
    def _write_endpoint_file(self):
        # Original start() invokes this before the serving thread starts.
        self._httpd.RequestHandlerClass = SuiteHandler
        self._httpd.daemon_threads = False
        return super()._write_endpoint_file()
