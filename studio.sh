#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
launch_file="$script_dir/.launch-project"

framework_root() {
  local candidate
  local candidates=()
  if [[ -n "${MARINO_FRAMEWORK_HOME:-}" ]]; then
    candidates+=("$MARINO_FRAMEWORK_HOME")
  fi
  candidates+=("$(cd -- "$script_dir/../.." && pwd)/marino-framework")
  candidates+=("$HOME/code/marino-framework")
  for candidate in "${candidates[@]}"; do
    if [[ -f "$candidate/bin/marino_run" && -d "$candidate/platform" ]]; then
      (cd -- "$candidate" && pwd -P)
      return 0
    fi
  done
  echo "Set MARINO_FRAMEWORK_HOME to the Marino Framework directory." >&2
  return 2
}

resolve_project() {
  local input="$1"
  local dir base
  case "$input" in
    "~") input="$HOME" ;;
    "~/"*) input="$HOME/${input:2}" ;;
  esac
  if [[ ! -d "$input" ]]; then
    echo "Project directory not found: $input" >&2
    return 1
  fi
  dir="$(cd -- "$input" && pwd -P)"
  base="$(basename "$dir")"
  if [[ ! "$base" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] ||
     [[ ! -f "$dir/$base.mfproj" ]]; then
    echo "Expected $dir/$base.mfproj." >&2
    return 1
  fi
  printf '%s\n' "$dir"
}

if (( $# > 2 )); then
  echo "Usage: ./studio.sh [linux|windows|android|web] [project-path]" >&2
  exit 2
fi

platform="${1:-}"
project_path="${2:-}"
if (( $# == 1 )) && [[ "$platform" != linux && "$platform" != windows && "$platform" != android && "$platform" != web ]]; then
  project_path="$platform"
  platform="web"
fi
if [[ -z "$platform" ]]; then
  read -r -p "Platform (linux/windows/android/web): " platform || {
    echo "A platform is required." >&2
    exit 2
  }
fi

root_dir="$(framework_root)"
if [[ -n "$project_path" ]]; then
  project_path="$(resolve_project "$project_path")"
  printf '%s\n' "$project_path" > "$launch_file"
else
  rm -f "$launch_file"
fi

export MARINO_FRAMEWORK_HOME="$root_dir"
exec "$root_dir/bin/marino_run" "$platform" "$script_dir"
