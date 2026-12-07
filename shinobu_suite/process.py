"""Runtime metadata and PID inspection without signalling unrelated processes."""

import json
import os
from pathlib import Path

DIRECTORIES = ('shinobu', 'reiji_maigo', 'rasen_fuukin', 'jizaihou')


def read_json(path, *, ignore_decode_error=False):
    if not path.is_file():
        return {}
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except (FileNotFoundError, json.JSONDecodeError):
        if ignore_decode_error:
            return {}
        raise


def pid_alive(pid):
    if type(pid) is not int or pid <= 0:
        return False
    if os.name == 'nt':
        import ctypes
        from ctypes import wintypes
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        kernel.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
        kernel.OpenProcess.restype = wintypes.HANDLE
        kernel.WaitForSingleObject.argtypes = (wintypes.HANDLE, wintypes.DWORD)
        kernel.CloseHandle.argtypes = (wintypes.HANDLE,)
        handle = kernel.OpenProcess(0x100000, False, pid)
        if not handle:
            error = ctypes.get_last_error()
            if error == 87:  # ERROR_INVALID_PARAMETER: process does not exist.
                return False
            if error == 5:  # ERROR_ACCESS_DENIED: process exists under higher privilege.
                return True
            raise ctypes.WinError(error)
        try:
            result = kernel.WaitForSingleObject(handle, 0)
            if result == 0xFFFFFFFF:
                raise ctypes.WinError(ctypes.get_last_error())
            return result == 258  # WAIT_TIMEOUT: process has not exited.
        finally:
            if not kernel.CloseHandle(handle):
                raise ctypes.WinError(ctypes.get_last_error())
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    proc_root = Path('/proc')
    if proc_root.is_dir():
        try:
            stat = (proc_root / str(pid) / 'stat').read_text(encoding='utf-8', errors='replace')
        except FileNotFoundError:
            return False
        except OSError:
            return True
        rparen = stat.rfind(')')
        if rparen != -1 and stat[rparen + 1:].lstrip().startswith(('Z', 'X')):
            return False
    return True


def initialize(home):
    for name in DIRECTORIES:
        (home / name).mkdir(parents=True, exist_ok=True)
    config = home / 'suite.json'
    if not config.exists():
        with config.open('x', encoding='utf-8') as stream:
            json.dump({'schema_version': 1, 'directories': list(DIRECTORIES)}, stream)
    return {'home': str(home), 'directories': list(DIRECTORIES)}


def status(home):
    from .runtime import select_frontend
    lock = home / 'runtime/pid.lock'
    state = read_json(home / 'runtime/state.json', ignore_decode_error=True)
    pid = read_json(lock, ignore_decode_error=True).get('pid') if lock.exists() else None
    alive = pid_alive(pid)
    return {**state, 'home': str(home), 'pid': pid, 'pid_alive': alive,
            'lock_present': lock.exists(),
            'frontend': state.get('frontend', select_frontend()),
            'state': 'running' if state and alive else 'stopped' if not lock.exists() and not pid else 'stale_or_starting'}
