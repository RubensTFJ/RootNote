#!/usr/bin/env bash

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"

RUN_CHECKS=true
DRY_RUN=false

usage() {
  cat <<'EOF'
Deploy the current RootNote website to Expo production hosting.

Usage:
  npm run deploy:web -- [options]
  ./scripts/deploy-web.sh [options]

Options:
  --skip-checks  Skip tests, typecheck, and lint before exporting.
  --dry-run      Show the export and deployment commands without running them.
  -h, --help     Show this help.

By default the script validates RootNote, creates a fresh web export, uploads
it to Expo Hosting, and promotes the deployment to https://rootnote.expo.app.
It does not start an Android or iOS compilation.
EOF
}

while (($#)); do
  case "$1" in
    --skip-checks) RUN_CHECKS=false ;;
    --dry-run) DRY_RUN=true ;;
    -h|--help) usage; exit 0 ;;
    *) printf 'Unknown option: %s\n\n' "$1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

cd "$PROJECT_DIR"

for command_name in node npm npx; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    printf 'Missing required command: %s\n' "$command_name" >&2
    exit 1
  fi
done

if [[ ! -f app.json || ! -f eas.json || ! -f package.json ]]; then
  printf 'Run this script from the RootNote project; required Expo files are missing.\n' >&2
  exit 1
fi

if [[ ! -d node_modules ]]; then
  printf 'Installing project dependencies...\n'
  npm ci
fi

if [[ "$RUN_CHECKS" == true ]]; then
  printf '\nChecking RootNote before deployment...\n'
  npm test
  npm run typecheck
  npm run lint
fi

if [[ "$DRY_RUN" == true ]]; then
  printf '\nDry run complete. Nothing was exported or deployed.\n'
  printf 'Export: npm run export:web\n'
  printf 'Deploy: npx --yes eas-cli@latest deploy --prod --non-interactive --dev-domain rootnote\n'
  exit 0
fi

if ! npx --yes eas-cli@latest whoami >/dev/null 2>&1; then
  printf '\nExpo login is required. Follow the prompt below.\n'
  npx --yes eas-cli@latest login
fi

printf '\nExporting the current RootNote website...\n'
npm run export:web

printf '\nUploading RootNote to Expo production hosting...\n'
npx --yes eas-cli@latest deploy --prod --non-interactive --dev-domain rootnote

printf '\nRootNote is live at https://rootnote.expo.app.\n'
