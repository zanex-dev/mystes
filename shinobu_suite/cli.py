"""Suite lifecycle commands. No automatic plugin discovery or network downloads."""

import argparse
from contextlib import ExitStack, closing
import http.client
import importlib
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import threading
import time

from .process import DIRECTORIES, initialize, pid_alive, read_json, status


def output(value, as_json):
    print(json.dumps(value, ensure_ascii=False, indent=None if as_json else 2), flush=True)


def serve(args, home):
    from .runtime import SuiteDaemon, quad_fusion, select_frontend
    from shinobu_core.runtime.state_machine import PetStateMachine
    initialize(home)
    runtime = home / 'runtime'
    runtime.mkdir(exist_ok=True)
    lock = runtime / 'pid.lock'
    try:
        stream = lock.open('x', encoding='utf-8')
    except FileExistsError as exc:
        raise RuntimeError('single-writer PID lock already exists; inspect status or stop first') from exc
    with ExitStack() as cleanup:
        cleanup.callback(lock.unlink)
        with stream:
            stream.write(json.dumps({'pid': os.getpid()}))
            stream.flush()
        cleanup.callback((runtime / 'state.json').unlink, missing_ok=True)
        session = cleanup.enter_context(quad_fusion.open_quad_fusion(home))
        daemon = SuiteDaemon(session.orchestrator, PetStateMachine(), port=args.port, home=home / 'shinobu',
                             frontend=select_frontend(args.frontend_dir))
        daemon.session = session
        daemon.stop_event = threading.Event()
        cleanup.callback(daemon.stop)
        if threading.current_thread() is threading.main_thread():
            for signum in (signal.SIGTERM, signal.SIGINT):
                previous = signal.signal(signum, lambda *_: daemon.stop_event.set())
                cleanup.callback(signal.signal, signum, previous)
        info = daemon.start(start_heartbeat=False)
        state = {key: info[key] for key in ('host', 'port', 'url', 'pid')}
        state['frontend'] = daemon.frontend
        temporary = runtime / 'state.tmp'
        temporary.write_text(json.dumps(state), encoding='utf-8')
        temporary.replace(runtime / 'state.json')
        output(status(home), args.json)
        daemon.stop_event.wait()
        # Drain active requests before ExitStack closes the four kernels in reverse order.
        daemon.stop()
        with daemon.chat_lock:
            return 0


def start(args, home):
    if args.host not in ('127.0.0.1', 'localhost', '::1'):
        raise ValueError('host must be loopback: 127.0.0.1, localhost or ::1')
    if not 0 <= args.port <= 65535:
        raise ValueError('port must be in 0..65535')
    if args.foreground:
        return serve(args, home)
    if (home / 'runtime/pid.lock').exists():
        raise RuntimeError('single-writer PID lock already exists')
    home.mkdir(parents=True, exist_ok=True)
    command = [sys.executable, '-B', '-W', 'error::ResourceWarning', '-m', 'shinobu_suite',
               'start', '--home', str(home), '--host', args.host, '--port', str(args.port), '--foreground', '--json']
    if args.frontend_dir:
        command.extend(('--frontend-dir', str(Path(args.frontend_dir).resolve())))
    options = {'creationflags': subprocess.DETACHED_PROCESS | subprocess.CREATE_NO_WINDOW} if os.name == 'nt' else {'start_new_session': True}
    with (home / 'daemon.log').open('a', encoding='utf-8') as log:
        child = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                                 cwd=Path(__file__).resolve().parents[1], **options)
    # Retain and reap the child while the launcher is alive, without a live-Popen destructor.
    threading.Thread(target=child.wait, daemon=True).start()
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        state = status(home)
        if state.get('pid') == child.pid and state.get('state') == 'running':
            output(state, args.json)
            return 0
        if child.poll() is not None:
            raise RuntimeError(f'daemon exited {child.returncode}; see {home / "daemon.log"}')
        time.sleep(.05)
    raise RuntimeError(f'daemon startup timed out; inspect {home / "daemon.log"} and run stop')


def stop(home):
    state = status(home)
    if state['pid_alive']:
        pid = state['pid']
        endpoint = read_json(home / 'shinobu/runtime/endpoint.json')
        if endpoint.get('pid') != pid or endpoint.get('host') != '127.0.0.1':
            raise RuntimeError('PID lock and loopback endpoint do not match; refusing to stop')
        with closing(http.client.HTTPConnection('127.0.0.1', endpoint['port'], timeout=10)) as conn:
            conn.request('POST', '/api/suite/stop', body=b'',
                         headers={'Authorization': 'Bearer ' + endpoint['token']})
            response = conn.getresponse()
            response.read()
            if response.status != 200:
                raise RuntimeError(f'daemon refused graceful stop: HTTP {response.status}')
        deadline = time.monotonic() + 20
        while (home / 'runtime/pid.lock').exists() or pid_alive(pid):
            if time.monotonic() >= deadline:
                raise RuntimeError('graceful stop timed out; PID lock retained')
            time.sleep(.05)
    elif state['lock_present']:
        for name in ('runtime/state.json', 'shinobu/runtime/endpoint.json', 'runtime/pid.lock'):
            (home / name).unlink(missing_ok=True)
    return status(home)


def doctor(home, frontend_dir=None):
    import quad_fusion
    from .runtime import select_frontend
    cores = {}
    for name in ('shinobu_core', 'reiji_maigo', 'rasen_fuukin', 'jizaihou'):
        try:
            module = importlib.import_module(name)
            cores[name] = {'importable': True, 'version': module.__version__}
        except ImportError as exc:
            cores[name] = {'importable': False, 'error': str(exc)}
    state = status(home)
    directories = {name: (home / name).is_dir() for name in DIRECTORIES}
    # Construct strings in pieces so the purity gate also covers its own implementation.
    forbidden = ('acerola' + '_orion', 'acerola' + '-orion', 'urllib' + '.request', 'c:' + '\\users\\')
    exempt_root_docs = {
        'README.md', 'README_ZH.md',
        'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md',
        'JOINT_GUIDE.md', 'JOINT_GUIDE_ZH.md',
    }
    exempt_dirs = {
        '.git', '.suite-home', '__pycache__', '.pytest_cache',
        'build', 'dist', '.venv', '_versions',
    }
    pollution = []
    root = Path(__file__).resolve().parents[1]
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [name for name in dirnames if name not in exempt_dirs and not name.endswith('.egg-info')]
        rel_dir = Path(dirpath).relative_to(root)
        for filename in filenames:
            if rel_dir == Path('.') and filename in exempt_root_docs:
                continue
            path = Path(dirpath) / filename
            if any(word.encode() in path.read_bytes().lower() for word in forbidden):
                pollution.append(str(path.relative_to(root)))
    lock_ok = not state['lock_present'] or (state['pid_alive'] and state['state'] == 'running')
    return {'ok': all(item['importable'] for item in cores.values()) and all(directories.values())
            and lock_ok and not pollution, 'cores': cores, 'directories': directories,
            'single_writer': {'ok': lock_ok, 'lock_present': state['lock_present'], 'pid_alive': state['pid_alive']},
            'pollution': pollution, 'frontend': state['frontend'] if state['pid_alive'] else select_frontend(frontend_dir)}


def main(argv=None):
    parser = argparse.ArgumentParser(prog='shinobu-suite')
    commands = parser.add_subparsers(dest='command', required=True)
    for name in ('init', 'start', 'stop', 'status', 'doctor'):
        command = commands.add_parser(name)
        command.add_argument('--home', type=Path, default=Path(os.environ.get('SHINOBU_SUITE_HOME', '~/.shinobu-suite')).expanduser())
        command.add_argument('--json', action='store_true')
        if name in ('start', 'doctor'):
            command.add_argument('--frontend-dir')
        if name == 'start':
            command.add_argument('--host', default='127.0.0.1', help='Loopback aliases bind to 127.0.0.1')
            command.add_argument('--port', type=int, default=18790)
            command.add_argument('--foreground', action='store_true')
    args = parser.parse_args(argv)
    home = args.home.expanduser().resolve()
    try:
        if args.command == 'start':
            return start(args, home)
        result = (initialize(home) if args.command == 'init' else stop(home) if args.command == 'stop'
                  else doctor(home, args.frontend_dir) if args.command == 'doctor' else status(home))
        output(result, args.json)
        return 1 if result.get('ok') is False else 0
    except (OSError, ValueError, RuntimeError, ImportError) as exc:
        output({'error': str(exc)}, args.json)
        return 1
