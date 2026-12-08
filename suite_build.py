"""Small PEP 517 wheel/sdist backend using only the standard library."""

import base64
import csv
import hashlib
import io
from pathlib import Path
import tarfile
import tomllib
import zipfile

ROOT = Path(__file__).resolve().parent
PROJECT = tomllib.loads((ROOT / 'pyproject.toml').read_text(encoding='utf-8'))['project']
STEM = 'shinobu_suite-' + PROJECT['version']
INFO = STEM + '.dist-info'


def build_wheel(wheel_directory, config_settings=None, metadata_directory=None):
    return _wheel(wheel_directory, editable=False)


def build_editable(wheel_directory, config_settings=None, metadata_directory=None):
    return _wheel(wheel_directory, editable=True)


def _metadata_bytes():
    metadata_lines = [
        'Metadata-Version: 2.4',
        f'Name: {PROJECT["name"]}',
        f'Version: {PROJECT["version"]}',
        f'Requires-Python: {PROJECT["requires-python"]}',
    ]
    if 'license' in PROJECT:
        metadata_lines.append(f'License-Expression: {PROJECT["license"]}')
    for lf in PROJECT.get('license-files', []):
        metadata_lines.append(f'License-File: {lf}')
    return ('\n'.join(metadata_lines) + '\n').encode('utf-8')


def _wheel(directory, editable):
    name = STEM + '-py3-none-any.whl'
    license_files = PROJECT.get('license-files', [])
    entries = {
        INFO + '/METADATA': _metadata_bytes(),
        INFO + '/WHEEL': b'Wheel-Version: 1.0\nGenerator: suite_build\nRoot-Is-Purelib: true\nTag: py3-none-any\n',
        INFO + '/entry_points.txt': b'[console_scripts]\nshinobu-suite = shinobu_suite.cli:main\n',
    }
    for lf in license_files:
        entries[INFO + '/licenses/' + lf] = (ROOT / lf).read_bytes()
    if editable:
        entries['shinobu_suite.pth'] = (str(ROOT) + '\n').encode('utf-8')
    else:
        for path in [ROOT / 'quad_fusion.py', *(ROOT / 'shinobu_suite').glob('*.py')]:
            entries[path.relative_to(ROOT).as_posix()] = path.read_bytes()
        for fname in ('LICENSE', 'README.md', 'README_ZH.md', 'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md'):
            entries[fname] = (ROOT / fname).read_bytes()
        for path in (ROOT / 'frontend').rglob('*'):
            if path.is_file() and '_versions' not in path.parts and '__pycache__' not in path.parts:
                entries[path.relative_to(ROOT).as_posix()] = path.read_bytes()
    record = io.StringIO(newline='')
    writer = csv.writer(record)
    for path, data in entries.items():
        digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b'=').decode()
        writer.writerow((path, 'sha256=' + digest, len(data)))
    writer.writerow((INFO + '/RECORD', '', ''))
    entries[INFO + '/RECORD'] = record.getvalue().encode('utf-8')
    with zipfile.ZipFile(Path(directory) / name, 'w', compression=zipfile.ZIP_DEFLATED) as wheel:
        for path, data in entries.items():
            wheel.writestr(path, data)
    return name


def build_sdist(sdist_directory, config_settings=None):
    name = STEM + '.tar.gz'
    root_files = (
        'pyproject.toml', 'suite_build.py', 'quad_fusion.py', 'smoke_quad_fusion.py',
        'LICENSE', 'README.md', 'README_ZH.md', 'JOINT_GUIDE.md', 'JOINT_GUIDE_ZH.md',
        'AGENTS.md', 'JOINT_PROTOCOL.md', 'JOINT_PROTOCOL_ZH.md',
    )
    with tarfile.open(Path(sdist_directory) / name, 'w:gz') as archive:
        metadata = _metadata_bytes()
        info = tarfile.TarInfo(STEM + '/PKG-INFO')
        info.size = len(metadata)
        archive.addfile(info, io.BytesIO(metadata))
        paths = [ROOT / fname for fname in root_files if (ROOT / fname).is_file()]
        for folder in ('shinobu_suite', 'frontend', 'scripts', 'tests', 'configs'):
            paths.extend(path for path in (ROOT / folder).rglob('*')
                         if path.is_file() and '__pycache__' not in path.parts and '_versions' not in path.parts)
        for path in paths:
            archive.add(path, arcname=STEM + '/' + path.relative_to(ROOT).as_posix())
    return name
