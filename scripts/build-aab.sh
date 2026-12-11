#!/usr/bin/env bash
set -euo pipefail

# Syncs latest www/ assets and builds a release Android App Bundle (.aab) for Google Play.
if [ ! -d "android" ]; then
  echo "android/ directory not found. Run 'bash scripts/setup-android.sh' first."
  exit 1
fi

echo "Syncing www/ -> android/..."
npx cap sync android

cd android

# Sign if keystore env vars or keystore.properties are configured; otherwise build unsigned bundle.
if [ -n "${ANDROID_KEYSTORE_PATH:-}" ] && [ -n "${ANDROID_KEYSTORE_PASS:-}" ] && [ -n "${ANDROID_KEY_ALIAS:-}" ] && [ -n "${ANDROID_KEY_PASS:-}" ]; then
  echo "Building signed release AAB..."
  ./gradlew bundleRelease \
    -Pandroid.injected.signing.store.file="$ANDROID_KEYSTORE_PATH" \
    -Pandroid.injected.signing.store.password="$ANDROID_KEYSTORE_PASS" \
    -Pandroid.injected.signing.key.alias="$ANDROID_KEY_ALIAS" \
    -Pandroid.injected.signing.key.password="$ANDROID_KEY_PASS"
else
  echo "Building release AAB (unsigned — configure signing in Android Studio or env vars for Play Store upload)..."
  ./gradlew bundleRelease
fi

AAB_PATH=$(find app/build/outputs/bundle/release -name "*.aab" | head -n 1 || true)
echo "Build complete: android/${AAB_PATH:-app/build/outputs/bundle/release/}"
