#!/usr/bin/env bash

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"

RUN_CHECKS=true
BUMP_VERSION=true
DRY_RUN=false

usage() {
  cat <<'EOF'
Build a new RootNote Android APK with Expo EAS.

Usage:
  npm run build:apk -- [options]
  ./scripts/build-android-apk.sh [options]

Options:
  --skip-checks  Skip tests, typecheck, and lint before uploading.
  --no-bump      Do not increment expo.android.versionCode in app.json.
  --dry-run      Validate the script and show the build command without running it.
  -h, --help     Show this help.

By default the script validates the app, increments the Android build number,
uploads the current working tree, places an EAS preview APK build in Expo's
queue, and exits without waiting for compilation to finish.
EOF
}

while (($#)); do
  case "$1" in
    --skip-checks) RUN_CHECKS=false ;;
    --no-bump) BUMP_VERSION=false ;;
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
  printf '\nChecking RootNote before upload...\n'
  npm test
  npm run typecheck
  npm run lint
fi

if [[ "$DRY_RUN" == true ]]; then
  printf '\nDry run complete. No version was changed and no build was started.\n'
  printf 'Command: EAS_NO_VCS=1 npx --yes eas-cli@latest build --platform android --profile preview --non-interactive --no-wait\n'
  exit 0
fi

if ! npx --yes eas-cli@latest whoami >/dev/null 2>&1; then
  printf '\nExpo login is required. Follow the prompt below.\n'
  npx --yes eas-cli@latest login
fi

if [[ "$BUMP_VERSION" == true ]]; then
  node <<'NODE'
const fs = require('node:fs');

const configPath = 'app.json';
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const current = config?.expo?.android?.versionCode;

if (!Number.isInteger(current) || current < 1) {
  throw new Error('expo.android.versionCode must be a positive integer in app.json');
}

config.expo.android.versionCode = current + 1;
fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Android versionCode: ${current} -> ${current + 1}`);
NODE
else
  printf '\nKeeping the current Android versionCode.\n'
fi

BUILD_ARGS=(build --platform android --profile preview --non-interactive --no-wait)

printf '\nUploading RootNote and starting the Expo APK build...\n'
EAS_NO_VCS=1 npx --yes eas-cli@latest "${BUILD_ARGS[@]}"
printf '\nRootNote was uploaded and its APK build was added to the Expo queue.\n'
