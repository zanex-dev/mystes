"""HTTP daemon implementation, imported only when the four cores are available."""

from urllib.parse import urlsplit

from shinobu_core.server.daemon import DaemonServer, _DaemonRequestHandler

from .process import ensure_port_available
from .runtime import DEFAULT_FRONTEND_DIR, pulse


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

    def start(self, *, start_heartbeat=True):
        if not self._running and self._requested_port:
            ensure_port_available(self._requested_port, self.host)
        return super().start(start_heartbeat=start_heartbeat)
