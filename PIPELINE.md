# ReGrid: Mobile App & Store Release Pipeline

This project wraps your optimized HTML5 game (`www/`) with **Capacitor 8** so one codebase ships to **Google Play (Android 16 / API 36)** first and **Apple App Store (iOS)** next.

---

## Project Structure

- `www/` — Optimized production web bundle (ready for Web, Android WebView, and iOS WKWebView):
  - `www/index.html` — Lightweight HTML shell (`<svg><defs>` symbol sprite sheet, `viewport-fit=cover`, zero blocking external fonts)
  - `www/styles.css` — Purged CSS + fixed missing title/timer utilities + GPU-composited animations + safe-area insets
  - `www/app.js` — Optimized game engine (pre-rendered comet sprites, cached DOM/SVG updates, event delegation, low-latency `pointerdown`, Web Audio gapless music, Capacitor lifecycle/back-button/haptics bridge)
  - `www/assets/audio/coin-op_comfort.m4a` — Home screen music track compressed to 64 kbps AAC-LC (`1.31 MB`, down from `3.78 MB` MP3)
  - `www/assets/audio/game-music.m4a` — Gameplay music track extracted and compressed to 64 kbps AAC-LC (`960 KB`, down from `3.68 MB` base64 HTML / `2.77 MB` MP3)
  - `www/assets/icons/icon.svg` — Source vector icon
  - `www/manifest.webmanifest` — App metadata
- `capacitor.config.json` — Native app ID (`com.regrid.game`), `webDir: "www"`, splash & status bar settings
- `package.json` — Capacitor 8 dependencies and build scripts
- `scripts/` — Helper scripts for audio compression, Android project setup, and `.aab` builds
- `.github/workflows/android-play-release.yml` — Automated CI/CD pipeline to build & sign Google Play `.aab` bundles
- `regrid_primary_color_memory_game.html` — Original single-file backup (untouched)

> **Audio Status:** Both `coin-op_comfort` (home screen) and `game-music` (gameplay) are now compressed to 64 kbps AAC-LC `.m4a` inside `www/assets/audio/`, cutting total audio from `6.55 MB` to `2.27 MB` (`~65%` reduction) while remaining natively compatible with Android WebView and iOS WKWebView.

---

## Stage 1: Prerequisites on Your Mac

1. **Install Homebrew packages (Node 22+, JDK 21, and optional FFmpeg for audio compression):**
   ```bash
   brew install node@22 openjdk@21 ffmpeg
   ```
   Ensure `node` and `java` are on your `PATH` (follow Homebrew's post-install instructions for `openjdk@21` and `node@22`).

2. **Install Android Studio** (for the Android SDK, emulator, and Play Store release testing):
   - Download Android Studio from Google and install **Android SDK Platform 36 (Android 16)** + **Android SDK Build-Tools** via SDK Manager.
   - Set `ANDROID_HOME="$HOME/Library/Android/sdk"` in `~/.zshrc`.

3. **Re-compress Audio After Adding/Updating Tracks:**
   ```bash
   npm run audio:optimize
   ```
   *(Uses macOS built-in `afconvert`—or `ffmpeg` on Linux—to encode `.mp3`/`.wav` tracks into 64 kbps AAC-LC `.m4a`.)*

4. **Test Locally in Browser / Mobile Viewport:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:8080` in Chrome/Safari (using DevTools mobile device mode to test touch input and Web Audio music playback).

---

## Stage 2: Build the Native Android Project (Capacitor 8)

1. **Customize your App ID (do this BEFORE your first Google Play upload — it cannot be changed later):**
   Edit `appId` in `capacitor.config.json` (e.g. `com.yourname.regrid`). Also update `packageName` in `.github/workflows/android-play-release.yml`.

2. **Capacitor & Google Play PNG Assets (Pre-generated):**
   Ready-to-use PNGs are already generated in `assets/` (for `npx capacitor-assets generate` used by `scripts/setup-android.sh`) and `store-assets/` (`play-icon-512.png` and `feature-graphic-1024x500.png` for Google Play Console). Replace or customize them anytime before release.

3. **Initialize Capacitor Android & Sync:**
   ```bash
   bash scripts/setup-android.sh
   ```
   Verify inside `android/variables.gradle` that Capacitor 8 sets:
   - `compileSdkVersion = 36`
   - `targetSdkVersion = 36` (required by Google Play since August 31, 2026)

4. **Test on a Real Android Device or Emulator:**
   ```bash
   npm run android:open
   ```
   In Android Studio, click **Run** to verify:
   - Title screen 3D sphere animation & reveal fade
   - Touch latency across all 6 modes (`Invasion`, `Sequence`, `Pairs`, `Waldo`, `Filter`, `React`)
   - Backgrounding the app pauses music and freezes timed countdowns cleanly
   - Android hardware/gesture Back button navigates back to Home instead of exiting mid-game

---

## Stage 3: Signing & Publishing to Google Play Store

1. **Generate a Private Upload Keystore (once, keep safe & NEVER commit to Git):**
   ```bash
   keytool -genkey -v -keystore regrid-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias regrid
   ```

2. **Enable R8 Code Shrinking (in `android/app/build.gradle`):**
   Under `buildTypes { release { ... } }`, set `minifyEnabled true` and `shrinkResources true` to minimize APK/AAB overhead.

3. **Build the Signed Android App Bundle (`.aab`):**
   ```bash
   export ANDROID_KEYSTORE_PATH="/absolute/path/to/regrid-upload.jks"
   export ANDROID_KEYSTORE_PASS="your_store_password"
   export ANDROID_KEY_ALIAS="regrid"
   export ANDROID_KEY_PASS="your_key_password"
   npm run android:aab
   ```
   Output: `android/app/build/outputs/bundle/release/app-release.aab`.

4. **Google Play Console Checklist:**
   - **Play Console Account:** Register a Google Play Developer account (\$25 one-time fee).
   - **Store Listing Assets:**
     - App Icon: `512x512` PNG
     - Feature Graphic: `1024x500` PNG/JPG
     - Phone Screenshots: at least 2–8 screenshots (`1080x1920` or `9:16`) showing Title, Invasion, Pairs, Filter/React, Daily Challenge
   - **App Content Declarations:**
     - **Privacy Policy URL:** Required even for offline games (state clearly that ReGrid stores game scores & streaks locally on-device via `localStorage` and collects zero personal data).
     - **Data Safety Form:** Declare no data collected or shared off-device.
     - **Content Rating (IARC):** Complete questionnaire (likely Everyone / PEGI 3).
     - **Target Audience & Ads:** Declare whether the app contains ads (currently None) and appropriate age rating.
   - **Testing & Rollout:**
     - Upload `.aab` to **Internal Testing** first to verify Play App Signing and device install.
     - Note for **new personal Play Console accounts**: Google requires a **Closed Testing** track (12+ testers opted in continuously for 14 days) before Production access is unlocked.

---

## Stage 4: Automated CI/CD Pipeline (GitHub Actions)

`.github/workflows/android-play-release.yml` automatically builds an `.aab` whenever you push a tag like `v1.0.0` or trigger the workflow manually:
- Add repository secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) to output signed `.aab` artifacts.
- Optionally add `PLAY_SERVICE_ACCOUNT_JSON` (Google Play Console API service account) to auto-publish straight to your `internal` testing track.

---

## Stage 5: Apple App Store Pipeline (Later)

Because ReGrid is built on Capacitor 8 with `www/` + safe-area CSS (`viewport-fit=cover`, `env(safe-area-inset-*)`), adding iOS later requires zero rewrite:

1. Install full **Xcode** from the Mac App Store + CocoaPods (`brew install cocoapods`).
2. Enroll in the **Apple Developer Program** (\$99/year).
3. Add and open the iOS native project:
   ```bash
   npm run cap:add:ios
   npx capacitor-assets generate --ios
   npm run ios:open
   ```
4. In Xcode:
   - Configure **Signing & Capabilities** with your Apple Team and Bundle Identifier (`com.yourname.regrid`).
   - Test on a real iPhone (especially Web Audio unlock, notch safe areas, and `100dvh` layout).
   - Select **Any iOS Device (arm64)** -> **Product > Archive** -> **Distribute App** -> **App Store Connect** -> **TestFlight** -> **App Review**.
