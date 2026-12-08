from contextlib import closing
import hashlib
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]


class SuiteTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=ROOT)
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.home = self.base / 'home'
        self.env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
        self.env.pop('SHINOBU_FRONTEND_DIR', None)

    def cli(self, command, *args, ok=True, env=None):
        result = subprocess.run(
            [sys.executable, '-B', '-W', 'error::ResourceWarning', '-m',
             'shinobu_suite', command, '--home', str(self.home), '--json', *args],
            cwd=ROOT, env=env or self.env, capture_output=True, text=True,
            encoding='utf-8', timeout=30)
        self.assertEqual(result.returncode, 0 if ok else 1, result.stdout + result.stderr)
        self.assertNotIn('ResourceWarning', result.stderr)
        return json.loads(result.stdout)

    def request(self, state, path, method='GET', data=None, auth=True):
        endpoint = json.loads((self.home / 'shinobu/runtime/endpoint.json').read_text())
        with closing(http.client.HTTPConnection(state['host'], state['port'], timeout=10)) as conn:
            headers = {'Authorization': 'Bearer ' + endpoint['token']} if auth else {}
            if data is not None:
                headers['Content-Type'] = 'application/json'
                data = json.dumps(data)
            conn.request(method, path, body=data, headers=headers)
            response = conn.getresponse()
            return response.status, response.read()

    def start(self, *args, env=None):
        state = self.cli('start', '--port', '0', *args, env=env)
        self.addCleanup(self.cli, 'stop')
        return state

    def test_lifecycle_builtin_and_read_only_pulse(self):
        initial = self.cli('init')
        config = self.home / 'suite.json'
        config.write_text('{"custom": true}', encoding='utf-8')
        self.cli('init')
        self.assertEqual(json.loads(config.read_text()), {'custom': True})
        self.assertEqual(len(initial['directories']), 4)
        doctor = self.cli('doctor')
        self.assertTrue(doctor['ok'], doctor)
        self.assertEqual(len(doctor['cores']), 4)
        self.assertFalse(self.cli('status')['pid_alive'])
        state = self.start()
        self.assertTrue(state['pid_alive'])
        self.assertEqual(state['frontend']['mode'], 'builtin')
        self.assertEqual(self.request(state, '/health')[0], 200)
        self.assertEqual(self.request(state, '/health', auth=False)[0], 401)
        import quad_fusion
        from shinobu_core.ui.web_console import render_console_html
        self.assertEqual(self.request(state, '/')[1].decode(), render_console_html())
        self.assertEqual(self.request(state, '/api/suite/pulse', auth=False)[0], 401)
        # Read-only means no file creation, data change, or mtime change, including WAL.
        def files():
            return {p.relative_to(self.home): (p.stat().st_mtime_ns, hashlib.sha256(p.read_bytes()).hexdigest())
                    for p in self.home.rglob('*') if p.is_file()}
        before = files()
        code, body = self.request(state, '/api/suite/pulse')
        self.assertEqual(code, 200, body)
        pulse = json.loads(body)
        self.assertEqual(set(pulse['cores']), {'shinobu', 'reiji', 'rasen', 'jizai'})
        self.assertEqual(pulse['frontend'], 'builtin')
        self.assertIn('active_episode_id', pulse)
        self.assertEqual(before, files())
        # A stale JRP announcement must survive a strictly read-only pulse request.
        slots = self.home / 'jizaihou/slots'
        slots.mkdir(exist_ok=True)
        stale = slots / 'malformed.json'
        stale.write_text('{', encoding='utf-8')
        before = files()
        self.assertEqual(self.request(state, '/api/suite/pulse')[0], 200)
        self.assertEqual(before, files())
        chat_code, _ = self.request(state, '/chat', 'POST', {'text': 'PRIVATE_SENTINEL', 'stream': False})
        self.assertEqual(chat_code, 200)
        _, pulse_body = self.request(state, '/api/suite/pulse')
        self.assertNotIn(b'PRIVATE_SENTINEL', pulse_body)
        self.assertNotIn(b'token', pulse_body.lower())
        self.assertTrue(self.cli('doctor')['ok'])
        self.cli('stop')
        self.assertFalse(self.cli('status')['pid_alive'])
        self.assertFalse((self.home / 'runtime/pid.lock').exists())
        self.assertFalse((self.home / 'runtime/state.json').exists())
        self.assertFalse((self.home / 'shinobu/runtime/endpoint.json').exists())
        self.cli('stop')

    def test_external_environment_traversal_and_fallback(self):
        frontend = self.base / 'ui'
        frontend.mkdir()
        (frontend / 'index.html').write_text('EXTERNAL_SENTINEL', encoding='utf-8')
        (frontend / 'asset.css').write_text('body{}', encoding='utf-8')
        (self.base / 'secret.txt').write_text('PRIVATE', encoding='utf-8')
        env = dict(self.env, SHINOBU_FRONTEND_DIR=str(frontend))
        state = self.start(env=env)
        self.assertEqual(state['frontend']['mode'], 'external')
        self.assertEqual(self.request(state, '/')[1], b'EXTERNAL_SENTINEL')
        self.assertEqual(self.request(state, '/asset.css')[1], b'body{}')
        from shinobu_core.ui.web_console import render_console_html
        self.assertEqual(self.request(state, '/ui')[1].decode(), render_console_html())
        self.assertEqual(self.request(state, '/asset.css', 'HEAD', auth=False), (200, b''))
        self.assertEqual(self.request(state, '/health', 'HEAD', auth=False), (405, b''))
        for byte_range, code, content_range, body in (
                ('bytes=0-3', 206, 'bytes 0-3/6', b'body'),
                ('bytes=6-', 416, 'bytes */6', b'')):
            with self.subTest(byte_range=byte_range), closing(
                    http.client.HTTPConnection(state['host'], state['port'], timeout=10)) as conn:
                conn.request('GET', '/asset.css', headers={'Range': byte_range})
                response = conn.getresponse()
                self.assertEqual(response.status, code)
                self.assertEqual(response.getheader('Content-Range'), content_range)
                self.assertEqual(response.getheader('Content-Type'), 'text/css; charset=utf-8')
                self.assertEqual(response.read(), body)
        compat_code, compat_body = self.request(state, '/api/compat')
        self.assertEqual(compat_code, 200)
        compat = json.loads(compat_body)
        self.assertTrue({'openai_base_url', 'model', 'api_key', 'events_url', 'bubble_url',
                         'mcp_config_exists', 'mcp_config_path', 'frontends'} <= compat.keys())
        self.assertEqual(compat['avatar_url'], state['url'] + '/api/avatar')
        self.assertEqual(compat['tts_url'], state['url'] + '/api/tts')
        self.assertEqual(compat['frontend']['mode'], 'external')
        for path in ('/../secret.txt', '/%2e%2e/secret.txt', '/%252e%252e/secret.txt',
                     '/..%5csecret.txt', '/C:/secret.txt', '/%2f%2fhost/secret.txt'):
            with self.subTest(path=path):
                self.assertIn(self.request(state, path)[0], (403, 404))
        self.assertEqual(self.request(state, '/health')[0], 200)
        self.assertEqual(json.loads(self.request(state, '/api/suite/pulse')[1])['frontend'], 'external')
        self.cli('stop')
        (frontend / 'index.html').unlink()
        state = self.start(env=env)
        self.assertEqual(state['frontend']['mode'], 'builtin')
        self.assertIn('missing', state['frontend']['reason'])
        self.assertEqual(self.request(state, '/')[1].decode(), render_console_html())

    def test_host_and_single_writer_rejections(self):
        self.assertIn('loopback', self.cli('start', '--host', '0.0.0.0', ok=False)['error'])
        state = self.start('--host', '::1')
        self.assertEqual(state['host'], '127.0.0.1')
        self.assertIn('lock', self.cli('start', '--port', '0', ok=False)['error'])
        self.assertEqual(self.cli('status')['pid'], state['pid'])
        self.assertEqual(self.request(state, '/health')[0], 200)

    def test_foreground_and_concurrent_start(self):
        with subprocess.Popen(
                [sys.executable, '-B', '-W', 'error::ResourceWarning', '-m', 'shinobu_suite',
                 'start', '--home', str(self.home), '--port', '0', '--foreground', '--json'],
                cwd=ROOT, env=self.env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                text=True, encoding='utf-8') as process:
            try:
                deadline = time.monotonic() + 20
                while not (self.home / 'runtime/state.json').exists():
                    self.assertIsNone(process.poll())
                    self.assertLess(time.monotonic(), deadline)
                    time.sleep(.05)
                self.assertIn('lock', self.cli('start', '--port', '0', ok=False)['error'])
                self.cli('stop')
                stdout, stderr = process.communicate(timeout=15)
                self.assertEqual(process.returncode, 0, stderr)
                self.assertTrue(json.loads(stdout)['pid_alive'])
                self.assertNotIn('ResourceWarning', stderr)
            finally:
                if process.poll() is None:
                    self.cli('stop')
                    process.wait(timeout=15)

    def test_frontend_priority_and_symlink_boundary(self):
        from shinobu_suite.runtime import select_frontend, static_file
        first, second = self.base / 'first', self.base / 'second'
        for directory in (first, second):
            directory.mkdir()
            (directory / 'index.html').write_text('test', encoding='utf-8')
        with patch.dict(os.environ, {'SHINOBU_FRONTEND_DIR': str(second)}):
            self.assertEqual(select_frontend(str(first))['directory'], str(first.resolve()))
        self.assertEqual(static_file(first, '/asset/../index.html'), None)
        # Use an in-memory resolved link when Windows does not grant symlink creation.
        with patch.object(Path, 'resolve', return_value=second / 'index.html'):
            self.assertIsNone(static_file(first, '/link.html'))

    def test_native_frontend_slot_reuse(self):
        from shinobu_suite import runtime
        from shinobu_core.ui import frontend_slot
        self.assertNotIn('_write_endpoint_file', runtime.SuiteDaemon.__dict__)
        self.assertIs(runtime.static_file, frontend_slot.static_file)
        self.assertNotIn('do_HEAD', runtime.SuiteHandler.__dict__)

    def test_status_tolerates_transient_empty_lock_and_access_denied_pid(self):
        from shinobu_suite.process import initialize, pid_alive, status
        initialize(self.home)
        runtime = self.home / 'runtime'
        runtime.mkdir(exist_ok=True)
        (runtime / 'pid.lock').write_text('', encoding='utf-8')
        transient = status(self.home)
        self.assertEqual(transient['state'], 'stale_or_starting')
        self.assertFalse(transient['pid_alive'])
        if os.name == 'nt':
            import ctypes
            with patch('ctypes.WinDLL') as mock_dll, patch('ctypes.get_last_error', return_value=5):
                mock_dll.return_value.OpenProcess.return_value = 0
                self.assertTrue(pid_alive(1234))
        else:
            with patch('os.kill', side_effect=PermissionError):
                self.assertTrue(pid_alive(1234))

    def test_purity_and_package_contract(self):
        import tomllib
        metadata = tomllib.loads((ROOT / 'pyproject.toml').read_text(encoding='utf-8'))
        self.assertEqual(metadata['project']['name'], 'shinobu-suite')
        self.assertEqual(metadata['project']['requires-python'], '>=3.15')
        self.assertEqual(metadata['project']['dependencies'], [])
        self.assertEqual(metadata['project']['license'], 'PolyForm-Noncommercial-1.0.0 AND MIT')
        self.assertEqual(metadata['project']['urls']['Repository'], 'https://github.com/zanex-dev/mystes')
        license_text = (ROOT / 'LICENSE').read_text(encoding='utf-8')
        self.assertIn('PolyForm Noncommercial License 1.0.0', license_text)
        self.assertIn('https://spdx.org/licenses/MIT.html', license_text)
        self.assertIn('https://github.com/zanex-dev/mystes', license_text)
        forbidden = ('acerola' + '_orion', 'acerola' + '-orion', 'urllib' + '.request',
                     'c:' + '\\users\\')
        exempt_root_docs = {
            'README.md', 'README_ZH.md',
            'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md',
            'JOINT_GUIDE.md', 'JOINT_GUIDE_ZH.md',
        }
        exempt_dirs = {
            '.git', '.suite-home', '.pytest_cache', '__pycache__',
            'build', 'dist', '.venv', '_versions',
        }
        binary_asset_suffixes = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico'}
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [name for name in dirnames if name not in exempt_dirs and not name.endswith('.egg-info')]
            rel_dir = Path(dirpath).relative_to(ROOT)
            for filename in filenames:
                if rel_dir == Path('.') and filename in exempt_root_docs:
                    continue
                path = Path(dirpath) / filename
                if path.suffix.lower() in binary_asset_suffixes:
                    raw = path.read_bytes()
                    self.assertGreater(len(raw), 0, str(path.relative_to(ROOT)))
                    if path.suffix.lower() == '.png':
                        self.assertTrue(raw.startswith(b'\x89PNG\r\n\x1a\n'), str(path.relative_to(ROOT)))
                    continue
                content = path.read_bytes().decode('utf-8', errors='replace').lower()
                for value in forbidden:
                    self.assertNotIn(value, content, str(path.relative_to(ROOT)))
                self.assertNotIn('\ufffd', content, str(path.relative_to(ROOT)))
                self.assertNotIn('?' * 3, content, str(path.relative_to(ROOT)))

    def test_joint_protocol_certificate(self):
        import re
        for name in ('JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md'):
            with self.subTest(document=name):
                text = (ROOT / name).read_text(encoding='utf-8')
                self.assertEqual(re.findall(r'^## (JP-\d+):', text, re.MULTILINE),
                                 [f'JP-{i}' for i in range(1, 11)])
                for term in ('https://spdx.org/licenses/MIT.html', 'PolyForm-Noncommercial-1.0.0',
                             'zanex-dev/mystes', 'Mode A', 'Mode B', '/api/suite/pulse', 'SHINOBU_FRONTEND_DIR',
                             'single-writer', 'pid.lock', '1 MiB', '64 KiB', '0.25s', '60s',
                             'ACEROLA' + '_ORION_DISABLE_PLUGINS', 'SHINOBU_DISABLE_PLUGINS',
                             'Filter / Denoiser',
                             'https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL.md',
                             'https://github.com/zanex-dev/shinobu/blob/main/FRONTEND_PROTOCOL_ZH.md'):
                    self.assertIn(term, text, (name, term))
                for stale in ('../shinobu-public', '../acerola' + '-orion-public',
                              'zanex-dev/shinobu-suite', '禁止初始化', 'do not initialize', '本单未授权',
                              'No six-repository changes', 'SHINOBU_BRIDGE_URL',
                              'ORION_SHINOBU_DISABLE', 'SHINOBU_ORION_DISABLE'):
                    self.assertNotIn(stale, text, (name, stale))

    def test_scanners_exclude_documents_versions_and_caches_but_reject_pollution(self):
        from shinobu_suite import cli
        from shinobu_suite.process import initialize
        fixture = self.base / 'fixture'
        fixture.mkdir()
        (fixture / 'pyproject.toml').write_bytes((ROOT / 'pyproject.toml').read_bytes())
        (fixture / 'LICENSE').write_bytes((ROOT / 'LICENSE').read_bytes())
        forbidden = ('acerola' + '_orion', 'acerola' + '-orion', 'urllib' + '.request',
                     'c:' + '\\users\\')
        for name in ('README.md', 'README_ZH.md', 'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md',
                     'JOINT_GUIDE.md', 'JOINT_GUIDE_ZH.md', '.git/objects/pack.idx',
                     '.suite-home/daemon.log', '_versions/nested/cli_v1.py',
                     '__pycache__/cached.py', '.pytest_cache/cached.py'):
            path = fixture / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('\n'.join(forbidden).upper(), encoding='utf-8')
        initialize(self.home)
        with patch(__name__ + '.ROOT', fixture), patch.object(cli, '__file__', str(fixture / 'shinobu_suite/cli.py')):
            self.assertTrue(cli.doctor(self.home)['ok'])
            self.test_purity_and_package_contract()
            for name, value in (('bad.py', forbidden[0]), ('bad.json', forbidden[1]),
                                ('notes.md', forbidden[2]), ('nested/bad.py', forbidden[3]),
                                ('nested/JOINT_PROTOCOL.md', forbidden[0])):
                with self.subTest(path=name):
                    path = fixture / name
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text(value.upper(), encoding='utf-8')
                    self.assertEqual(cli.doctor(self.home)['pollution'], [name.replace('/', os.sep)])
                    with self.assertRaises(AssertionError):
                        self.test_purity_and_package_contract()
                    path.unlink()

    def test_mode_a_configs_and_stdio_with_mode_b_daemon(self):
        import quad_fusion
        configs = {name: json.loads((ROOT / 'configs' / name).read_text(encoding='utf-8'))['mcpServers']
                   for name in ('mcp_client_full.json', 'mcp_client_readonly.json', 'shinobu_inbound_mcp.json')}
        full, readonly, inbound = configs.values()
        self.assertEqual(set(full), {'shinobu', 'reiji-maigo', 'rasen-fuukin', 'jizaihou'})
        self.assertEqual(set(readonly), {'reiji-maigo', 'jizaihou'})
        self.assertEqual(set(inbound), set(full) - {'shinobu'})
        self.assertTrue(all(item['timeout_sec'] == 15.0 and not item['disabled'] for item in inbound.values()))
        mode_a = self.base / 'mode_a'
        with quad_fusion.open_quad_fusion(mode_a) as session:
            self.assertEqual(set(session.kernel.plugins), {'reiji_maigo', 'rasen_fuukin', 'jizaihou'})
            self.assertIs(session.card_bridge._engine, session.reiji_engine)
        state = self.start()
        modules = {'shinobu': 'shinobu_core.server.cli', 'reiji': 'reiji_maigo.cli',
                   'rasen': 'rasen_fuukin.cli', 'jizai': 'jizaihou.cli'}
        homes = {'SHINOBU_HOME': self.home / 'shinobu', 'REIJI_MAIGO_HOME': mode_a / 'reiji_maigo',
                 'RASEN_FUUKIN_HOME': mode_a / 'rasen_fuukin', 'JIZAIHOU_HOME': mode_a / 'jizaihou'}
        for profile, counts in ((full, {'shinobu': 5, 'reiji-maigo': 8, 'rasen-fuukin': 7, 'jizaihou': 26}),
                                (readonly, {'reiji-maigo': 6, 'jizaihou': 13})):
            for name, config in profile.items():
                with self.subTest(profile='readonly' if profile is readonly else 'full', server=name):
                    env = dict(self.env)
                    env.update({key: str(homes[key]) if key in homes else value for key, value in config['env'].items()})
                    messages = [{'jsonrpc': '2.0', 'id': 1, 'method': 'initialize',
                                 'params': {'protocolVersion': '2024-11-05'}},
                                {'jsonrpc': '2.0', 'method': 'notifications/initialized'},
                                {'jsonrpc': '2.0', 'id': 2, 'method': 'tools/list'}]
                    result = subprocess.run([sys.executable, '-B', '-W', 'error::ResourceWarning', '-m',
                                             modules[config['command']], *config['args']], cwd=ROOT, env=env,
                                            input=''.join(json.dumps(m) + '\n' for m in messages),
                                            capture_output=True, text=True, encoding='utf-8', timeout=20)
                    self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                    self.assertNotIn('ResourceWarning', result.stderr)
                    replies = [json.loads(line) for line in result.stdout.splitlines()]
                    self.assertEqual(replies[0]['result']['protocolVersion'], '2024-11-05')
                    self.assertEqual(len(replies[1]['result']['tools']), counts[name])
        self.assertEqual(self.request(state, '/api/suite/pulse')[0], 200)

    def test_mode_b_pulse_serializes_with_chat_lock(self):
        from concurrent.futures import ThreadPoolExecutor
        import threading
        import quad_fusion
        from shinobu_suite import runtime
        from shinobu_core.runtime.state_machine import PetStateMachine
        with quad_fusion.open_quad_fusion(self.home) as session:
            daemon = runtime.SuiteDaemon(session.orchestrator, PetStateMachine(), port=0, home=self.home / 'shinobu')
            daemon.session = session
            daemon.frontend = runtime.select_frontend()
            daemon.stop_event = threading.Event()
            state = daemon.start(start_heartbeat=False)
            try:
                entered, requested = threading.Event(), threading.Event()
                original = runtime.pulse
                def observed(*args):
                    entered.set()
                    return original(*args)
                def request():
                    requested.set()
                    return self.request(state, '/api/suite/pulse')
                with patch.object(runtime, 'pulse', side_effect=observed), ThreadPoolExecutor(max_workers=1) as pool:
                    with daemon.chat_lock:
                        pending = pool.submit(request)
                        self.assertTrue(requested.wait(5))
                        self.assertFalse(entered.wait(.1))
                    self.assertEqual(pending.result(timeout=10)[0], 200)
                    self.assertTrue(entered.is_set())
            finally:
                daemon.stop()

    def test_wheel_and_sdist_include_docs_and_frontend(self):
        import tarfile
        import zipfile
        import suite_build
        required = {'LICENSE', 'README.md', 'README_ZH.md', 'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md'}
        required.update(path.relative_to(ROOT).as_posix()
                        for path in (ROOT / 'frontend').rglob('*') if path.is_file())
        dist = self.base / 'dist'
        dist.mkdir()
        wheel_name = suite_build.build_wheel(dist)
        sdist_name = suite_build.build_sdist(dist)
        self.assertEqual(wheel_name, suite_build.STEM + '-py3-none-any.whl')
        with zipfile.ZipFile(dist / wheel_name) as archive:
            self.assertFalse(required - set(archive.namelist()), 'wheel missing required files')
            metadata = archive.read(suite_build.INFO + '/METADATA').decode('utf-8')
            self.assertIn('License-Expression: PolyForm-Noncommercial-1.0.0 AND MIT\n', metadata)
            self.assertIn('License-File: LICENSE\n', metadata)
        with tarfile.open(dist / sdist_name, 'r:gz') as archive:
            names = {name.removeprefix(suite_build.STEM + '/') for name in archive.getnames()}
            self.assertFalse(required - names, 'sdist missing required files')
            self.assertIn('PKG-INFO', names)
            with archive.extractfile(suite_build.STEM + '/PKG-INFO') as pkg_info:
                metadata = pkg_info.read().decode('utf-8')
            self.assertIn('License-Expression: PolyForm-Noncommercial-1.0.0 AND MIT\n', metadata)
            self.assertIn('License-File: LICENSE\n', metadata)

    def test_sibling_discovery_supports_public_github_repo_names_and_guides(self):
        import tarfile
        import quad_fusion
        import suite_build
        ws = self.base / 'ws'
        repo = ws / 'mystes'
        repo.mkdir(parents=True)
        # Empty shinobu/ dir without shinobu_core must be skipped in favor of shinobu-public/shinobu_core.
        (ws / 'shinobu').mkdir()
        (ws / 'shinobu-public' / 'shinobu_core').mkdir(parents=True)
        (ws / 'reiji-maigo' / 'reiji_maigo').mkdir(parents=True)
        (ws / 'rasen-fuukin' / 'rasen_fuukin').mkdir(parents=True)
        (ws / 'jizaihou' / 'jizaihou').mkdir(parents=True)
        fake_path = []
        with patch.object(quad_fusion, '__file__', str(repo / 'quad_fusion.py')), patch.object(sys, 'path', fake_path):
            quad_fusion._ensure_sibling_repos_on_path()
        self.assertIn(str(ws / 'shinobu-public'), fake_path)
        self.assertNotIn(str(ws / 'shinobu'), fake_path)
        # Once shinobu/shinobu_core exists, the canonical GitHub repo folder takes precedence.
        (ws / 'shinobu' / 'shinobu_core').mkdir()
        fake_path2 = []
        with patch.object(quad_fusion, '__file__', str(repo / 'quad_fusion.py')), patch.object(sys, 'path', fake_path2):
            quad_fusion._ensure_sibling_repos_on_path()
        self.assertIn(str(ws / 'shinobu'), fake_path2)
        self.assertNotIn(str(ws / 'shinobu-public'), fake_path2)
        dist = self.base / 'dist'
        dist.mkdir()
        sdist_name = suite_build.build_sdist(dist)
        with tarfile.open(dist / sdist_name, 'r:gz') as archive:
            names = set(archive.getnames())
        for doc in ('JOINT_GUIDE.md', 'JOINT_GUIDE_ZH.md', 'AGENTS.md', 'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md'):
            self.assertIn(suite_build.STEM + '/' + doc, names)


if __name__ == '__main__':
    unittest.main()
