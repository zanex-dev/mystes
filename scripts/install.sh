#!/bin/sh
set -eu
repo=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
home="$repo/.suite-home"
port=18790
frontend=
start=
while [ "$#" -gt 0 ]; do
    case "$1" in
        --help|-h)
            printf '%s\n' 'Usage: install.sh [--home DIR] [--port PORT] [--frontend-dir DIR] [--start]'
            exit 0 ;;
        --home|--port|--frontend-dir)
            if [ "$#" -lt 2 ] || [ -z "$2" ]; then
                printf 'Missing or empty value for %s\n' "$1" >&2
                exit 2
            fi
            case "$1" in
                --home) home=$2 ;;
                --port) port=$2 ;;
                --frontend-dir) frontend=$2 ;;
            esac
            shift 2 ;;
        --start) start=yes; shift ;;
        *) printf 'Unknown option: %s\n' "$1" >&2; exit 2 ;;
    esac
done
python=
for candidate in "$repo/.venv/bin/python" "${VIRTUAL_ENV:+$VIRTUAL_ENV/bin/python}" python3.15 python3; do
    if [ -n "$candidate" ] && command -v "$candidate" >/dev/null 2>&1 &&
        "$candidate" -B -W error::ResourceWarning -c 'import sys; sys.exit(sys.version_info < (3, 15))' 2>/dev/null; then
        python=$(command -v "$candidate")
        break
    fi
done
if [ -z "$python" ]; then
    printf '%s\n' 'Python 3.15+ is required. Install Python 3.15+ or activate a compatible virtual environment.' >&2
    exit 1
fi
if ! "$python" -B -W error::ResourceWarning -c 'import importlib.util, sys; sys.exit(0 if importlib.util.find_spec("pip") else 1)'; then
    printf '%s\n' 'pip is required. Run the selected Python with -m ensurepip, then retry.' >&2
    exit 1
fi
case "$home" in /*) ;; *) home="$PWD/$home" ;; esac
case "$frontend" in ''|/*) ;; *) frontend="$PWD/$frontend" ;; esac
cd "$repo"
"$python" -B -W error::ResourceWarning -m pip install --no-deps --no-build-isolation --editable "$repo"
"$python" -B -W error::ResourceWarning -m shinobu_suite init --home "$home"
if [ -n "$start" ]; then
    set -- --home "$home" --port "$port"
    if [ -n "$frontend" ]; then set -- "$@" --frontend-dir "$frontend"; fi
    exec "$repo/scripts/app.sh" "$@"
fi
