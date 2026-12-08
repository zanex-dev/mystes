"""Standard-library discovery for installed packages and sibling public checkouts."""

import os
from pathlib import Path
import sys

CORE_REPOS = {
    'shinobu_core': ('shinobu', 'shinobu-public'),
    'reiji_maigo': ('reiji-maigo',),
    'rasen_fuukin': ('rasen-fuukin',),
    'jizaihou': ('jizaihou',),
}


def ensure_sibling_repos_on_path(repo_root=None):
    repo_root = Path(repo_root) if repo_root is not None else Path(__file__).resolve().parents[1]
    roots = [repo_root.parent, Path.cwd(), Path.cwd().parent]
    if workspace := os.environ.get('MYSTES_WORKSPACE'):
        roots.insert(0, Path(workspace).expanduser().resolve())
    for package, names in CORE_REPOS.items():
        for root in dict.fromkeys(roots):
            found = next((root / name for name in names if (root / name / package).is_dir()), None)
            if found is None:
                continue
            module = sys.modules.get(package)
            if module is not None and getattr(module, '__file__', None) is None:
                sys.modules.pop(package, None)
            if str(found) not in sys.path:
                sys.path.insert(0, str(found))
            break
