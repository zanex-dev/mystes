#!/bin/sh
set -eu
repo=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
# Resolve caller-supplied relative paths before changing to the repository root.
home="$repo/.suite-home"
port=18790
host=127.0.0.1
frontend=
command=app
browser=
no_open=
while [ "$#" -gt 0 ]; do
    case "$1" in
        --help|-h)
            printf '%s\n' 'Usage: app.sh [--home DIR] [--host LOOPBACK] [--port PORT] [--frontend-dir DIR] [--browser] [--no-open] [--stop]'
            exit 0 ;;
        --home|--host|--port|--frontend-dir)
            if [ "$#" -lt 2 ] || [ -z "$2" ]; then
                printf 'Missing or empty value for %s\n' "$1" >&2
                exit 2
            fi
            case "$1" in
                --home) home=$2 ;;
                --host) host=$2 ;;
                --port) port=$2 ;;
                --frontend-dir) frontend=$2 ;;
            esac
            shift 2 ;;
        --browser) browser=--browser; shift ;;
        --no-open) no_open=--no-open; shift ;;
        --stop) command=stop; shift ;;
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
case "$home" in /*) ;; *) home="$PWD/$home" ;; esac
case "$frontend" in ''|/*) ;; *) frontend="$PWD/$frontend" ;; esac
set -- -B -W error::ResourceWarning -m shinobu_suite "$command" --home "$home"
if [ "$command" = app ]; then
    set -- "$@" --host "$host" --port "$port"
    if [ -n "$frontend" ]; then set -- "$@" --frontend-dir "$frontend"; fi
    if [ -n "$browser" ]; then set -- "$@" "$browser"; fi
    if [ -n "$no_open" ]; then set -- "$@" "$no_open"; fi
fi
cd "$repo"
exec "$python" "$@"
