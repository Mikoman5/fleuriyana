import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The Android app's identity.
 *
 * appId becomes PERMANENT the moment the app is first uploaded to Google Play — it can
 * never be changed afterwards (a new id = a new app with no reviews or installs).
 * Until then it can still change: here, and `applicationId` in android/app/build.gradle.
 * The code `namespace` there can stay as it is, so changing the id never means moving
 * source files. The visible name is also in android/app/src/main/res/values/strings.xml.
 */
const config: CapacitorConfig = {
  appId: 'com.fleuriyana.app',
  appName: 'Fleuriyana',
  webDir: 'dist',
  // What the WebView shows before the page has drawn: the startup video's green, so
  // launch screen → video has no white flash. The app's own pages paint over it.
  backgroundColor: '#213A26',
  plugins: {
    // Android 15+ always draws edge to edge; Capacitor passes the system-bar sizes to the
    // page as --safe-area-inset-* CSS variables, which the layout pads with.
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover' },
    LocalNotifications: {
      // White silhouette in res/drawable; Android tints it with iconColor.
      smallIcon: 'ic_stat_fleuriyana',
      iconColor: '#C2185B',
    },
  },
};

export default config;
