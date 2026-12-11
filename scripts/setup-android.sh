#!/usr/bin/env bash
set -euo pipefail

# One-time Capacitor + Android project initialization for ReGrid
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js 22+ is required. Install via: brew install node@22"
  exit 1
fi

echo "1) Installing npm packages..."
npm install

if [ ! -d "android" ]; then
  echo "2) Creating Capacitor Android native project..."
  npx cap add android
fi

if [ -d "assets" ] && [ -f "assets/icon-only.png" ]; then
  echo "3) Generating adaptive Android & iOS icons/splash screens..."
  npx capacitor-assets generate
else
  echo "3) Skipping capacitor-assets (place 1024x1024 PNGs & 2732x2732 splash PNG in ./assets/ first; see PIPELINE.md)."
fi

echo "4) Syncing web bundle (www/) to Android project..."
npx cap sync android

echo "Done! Next: open Android Studio with 'npm run android:open' or build AAB with 'npm run android:aab'."
