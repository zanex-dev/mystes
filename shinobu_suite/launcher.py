"""Local desktop launch using installed browsers and the standard library."""

import os
from pathlib import Path
import shutil
import subprocess
import sys
import threading
from urllib.parse import quote, urlsplit
import webbrowser


def find_chromium_app_browser():
    if sys.platform == 'win32':
        for name, relative in (
                ('msedge', 'Microsoft/Edge/Application/msedge.exe'),
                ('chrome', 'Google/Chrome/Application/chrome.exe'),
                ('brave', 'BraveSoftware/Brave-Browser/Application/brave.exe')):
            executable = shutil.which(name)
            if executable:
                return name, executable
            for variable in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'):
                directory = os.environ.get(variable)
                if directory and (path := Path(directory) / relative).is_file():
                    return name, str(path)
    elif sys.platform == 'darwin':
        for name, bundle in (('msedge', 'Microsoft Edge'), ('chrome', 'Google Chrome'), ('brave', 'Brave Browser')):
            path = Path('/Applications') / (bundle + '.app') / 'Contents/MacOS' / bundle
            if path.is_file():
                return name, str(path)
    else:
        for name in ('microsoft-edge', 'google-chrome', 'chromium', 'chromium-browser', 'brave-browser'):
            executable = shutil.which(name)
            if executable:
                return name, executable
    return None, None


def build_launch_url(base_url, token):
    base = urlsplit(base_url)
    if (base.scheme not in ('http', 'https') or base.hostname not in ('127.0.0.1', 'localhost', '::1')
            or base.username is not None or base.password is not None
            or base.path not in ('', '/') or base.query or base.fragment):
        raise ValueError('launch URL must be a loopback HTTP origin')
    if base.port is not None and not 1 <= base.port <= 65535:
        raise ValueError('launch URL port must be in 1..65535')
    if not isinstance(token, str) or not token.strip():
        raise ValueError('launch token must be non-empty')
    return base_url.rstrip('/') + '/#token=' + quote(token, safe='')


def open_app_window(url, *, browser_only=False, no_open=False):
    if no_open:
        return {'opened': False, 'mode': 'none', 'browser': None}
    if not browser_only:
        name, executable = find_chromium_app_browser()
        if executable:
            options = ({'creationflags': subprocess.DETACHED_PROCESS | subprocess.CREATE_NO_WINDOW}
                       if os.name == 'nt' else {'start_new_session': True})
            child = subprocess.Popen([executable, f'--app={url}', '--new-window'],
                                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                     stderr=subprocess.DEVNULL, **options)
            threading.Thread(target=child.wait, daemon=True).start()
            return {'opened': True, 'mode': 'app', 'browser': name}
    return {'opened': bool(webbrowser.open(url)), 'mode': 'browser', 'browser': 'default'}
