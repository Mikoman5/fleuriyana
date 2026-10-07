# Fleuriyana — Android release guide

How the Android app is built, what Google Play requires, and what is still to do before
the first upload. Name and app ID are provisional until that upload.

## Google Play technical requirements — status

| Requirement | Status |
|---|---|
| Target API level (Play requires 35+ for new apps) | ✅ targets **36** (Android 16); runs on Android 7+ (API 24) |
| Android App Bundle (.aab) for upload | ✅ `npm run android:aab` |
| 16 KB memory page size (Android 15+ devices) | ✅ no native libraries; release APK passes `zipalign -c -P 16` |
| Edge-to-edge display (enforced on Android 15+) | ✅ handled for old and new WebViews (see "Edge-to-edge" below) |
| Notification permission (Android 13+) | ✅ asked only when Yana turns reminders on |
| Exact alarms (restricted by Play) | ✅ not requested; reminders are scheduled inexact, removed from the manifest |
| Photo/media access policy | ✅ no storage or media permissions; Android Photo Picker is used |
| Camera | ✅ no camera permission; the phone's camera app takes the picture |
| Adaptive, round and themed (monochrome) icons | ✅ (placeholder artwork) |
| Back button / predictive back | ✅ Back closes dialogs, asks before discarding a form, leaves from Home |
| Code shrinking | ✅ R8 on in release (APK 1.6 MB) |

**Permissions the app declares:** INTERNET (template default; the app makes no network
calls), POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED (re-arm reminders after a restart),
WAKE_LOCK. Nothing else.

## Commands

| | |
|---|---|
| `npm run android:debug` | build + debug APK (`android/app/build/outputs/apk/debug/`) |
| `npm run android:apk` | release APK (signed if `android/keystore.properties` exists) |
| `npm run android:aab` | release bundle for Play (`android/app/build/outputs/bundle/release/`) |
| `npm run android:icons` then `npm run android:assets` | redraw / regenerate icons + splash |
| `node tools/e2e-android.mjs <outDir>` | walkthrough on a running emulator with the debug APK installed |

**Version:** the app version is `version` in `package.json` (`0.1.0` → versionCode `100`;
`1.2.3` → `10203`). Bump it before every Play upload; Play rejects a versionCode it has seen.

## Before the first upload

1. **Final name and app ID.** The app ID (`com.fleuriyana.app`) is permanent after the first
   upload. To change it: `appId` in `capacitor.config.ts`, `applicationId` in
   `android/app/build.gradle`. To change the name: `appName` in `capacitor.config.ts`,
   `app_name`/`title_activity_main` in `android/app/src/main/res/values/strings.xml`,
   `app.name` in `src/i18n/en.ts` + `ru.ts`, `<title>` in `index.html`.

2. **Final icon.** Replace the placeholder in `tools/make-icons.mjs` (or put designed PNGs in
   `assets/`), then `npm run android:assets`. Keep the monochrome icon
   (`res/drawable/ic_launcher_monochrome.xml`) and notification icon
   (`res/drawable/ic_stat_fleuriyana.xml`) as single-colour silhouettes.

3. **Create the upload key — once, and keep it safe.** Store it OUTSIDE the project folder
   (and outside OneDrive sync if possible), with a backup:

   ```
   keytool -genkeypair -v -keystore C:\Users\mxita\keys\fleuriyana-upload.jks ^
     -alias fleuriyana -keyalg RSA -keysize 4096 -validity 10000
   ```

   Then create `android/keystore.properties` (gitignored — never commit it):

   ```
   storeFile=C:\\Users\\mxita\\keys\\fleuriyana-upload.jks
   storePassword=…
   keyAlias=fleuriyana
   keyPassword=…
   ```

   Use **Play App Signing** (the default): Google holds the real app-signing key and this is
   only the upload key, so a lost upload key can be reset through Play support.

4. `npm run android:aab` → upload `app-release.aab`.

## Play Console checklist

- **Testing rule for new personal developer accounts:** before production, Google requires a
  closed test with at least **12 testers opted in for 14 continuous days**. Plan for this
  (Yana plus friends/family), or publish under an organization account, which is exempt.
- **Store listing:** app icon 512×512 (`assets/play-store-icon-512.png`, placeholder);
  **feature graphic 1024×500 — to make**; **at least 2 phone screenshots — to take**;
  short and full description (EN, and RU if listing in Russian).
- **Privacy policy URL — required.** A one-page policy is enough; suggested text below.
- **Data safety:** the app collects **no data** and shares **no data** (everything stays on the
  phone; backups are files the user saves themselves). No account, no analytics, no ads.
- **Ads:** no. **App access:** no login needed. **Content rating:** complete the questionnaire
  (no user-generated sharing, no violence → Everyone/PEGI 3). **Target audience:** adults (18+)
  avoids the extra Families policy requirements.

### Suggested privacy policy text

> Fleuriyana stores your orchids, photos, care history and settings only on your device.
> The app has no account, sends nothing to us or to anyone else, and contains no analytics
> or advertising. Backups are files you choose to save or share yourself. Notifications are
> scheduled on your device. Uninstalling the app deletes its data from your device.
> Contact: [YOUR EMAIL]

## Edge-to-edge

Capacitor's `SystemBars` plugin (`insetsHandling: 'css'`): on WebView < 140 it pads the
WebView natively (page insets are 0); on WebView ≥ 140 the page is edge-to-edge and the CSS
uses `var(--safe-area-inset-*, env(safe-area-inset-*, 0px))`. Capacitor logs
"Error injecting safe area CSS" a few times at startup (it injects before the page exists);
harmless — it succeeds once the page has loaded.

## Still to test on a real phone

The emulator run (Android 16) covered: launch, camera and photo-picker hand-off, Back key,
notification permission prompt, a reminder firing with the app closed, backup → share sheet,
dark mode, and the R8 release build. On a real phone also check: taking an actual photo,
a reminder overnight and after a restart, backup to Google Drive then restore from it, and
a phone with a display cutout/notch.

**Startup video** (`src/assets/intro.mp4`, `src/intro/`): plays on every cold start, muted,
tap/Skip/Back to end it; skipped when "Remove animations" is on. Launch screen, WebView
background and intro share the green `#213A26`. Status/navigation-bar icons turn white
during the video. On the emulator's old WebView (Chrome 133) the bar strips stay white, so
those white icons vanish for the 10 s; on current WebViews (140+) the green fills behind
the bars — check this on a real phone. Note: the emulator must run with `-gpu host`; with
`swiftshader` its video decoder blanks the whole app (emulator-only).
