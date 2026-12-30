<div align="center">

<img src="readme/hero.png" width="100%" alt="Birchroll, a marble-painting maze puzzle for Android. No ads, no accounts, no internet permission.">

<a href="LICENSE"><img src="readme/badge-license.png" width="24%" alt="License: GPL 3.0 or later"></a>
<a href="#install"><img src="readme/badge-platform.png" width="24%" alt="Platform: Android 8 or later"></a>
<a href="https://github.com/heapthread/birchroll/releases/latest"><img src="readme/badge-release.png" width="24%" alt="Latest release"></a>

<a href="https://github.com/heapthread/birchroll/releases/latest"><img src="readme/link-download.png" width="24%" alt="Download the APK"></a>
<a href="#what-is-in-it"><img src="readme/link-features.png" width="24%" alt="What is in it"></a>
<a href="#privacy"><img src="readme/link-privacy.png" width="24%" alt="Privacy"></a>
<a href="#building"><img src="readme/link-build.png" width="24%" alt="Building"></a>

<br>

<img src="screenshots/play.gif" width="260" alt="The marble rolling through a maze and painting it">

</div>

<a name="how-to-play"></a>

## <img src="readme/h-play.png" width="100%" alt="How to play">

<img src="readme/t-play.png" width="100%" alt="Swipe, and the marble rolls until it meets a wall. Every tile it passes over is painted. Paint the whole floor to finish the level.">

<a name="screenshots"></a>

## <img src="readme/h-screens.png" width="100%" alt="Screenshots">

<img src="readme/screens.png" width="100%" alt="Screenshots of the home screen, a level, a coin level and the shop">

<a name="overview"></a>

## <img src="readme/h-overview.png" width="100%" alt="Overview">

<img src="readme/overview.png" width="100%" alt="10,000 levels plus 1,000 coin levels. Free, with no ads or purchases. No internet permission. Progress saved on the phone with backup files. TypeScript and Capacitor.">

<a name="install"></a>

## <img src="readme/h-install.png" width="100%" alt="Install">

<img src="readme/t-android.png" width="100%" alt="Android 8 or later.">

<a href="https://github.com/heapthread/birchroll/releases/latest"><img src="readme/link-install.png" width="100%" alt="1. Download the APK from the latest release. 2. Open it on the phone. Android asks you to allow installs from your browser."></a>

<img src="readme/t-release.png" width="100%" alt="The release notes list the SHA-256 of the APK and of the signing certificate. Uninstalling removes your progress, so export a backup first in Settings, Backup.">

<a name="what-is-in-it"></a>

## <img src="readme/h-features.png" width="100%" alt="What is in it">

<img src="readme/features.png" width="100%" alt="Puzzles: every level solved by a solver, no two alike, up to three stars, unlimited undo. Rewards: coins only from playing, 14 ball skins and 9 themes, daily goals. Comfort: light and dark, reduced motion, colour-blind patterns, sound and vibration switches. Your choice: traps and level summary can be turned off, optional daily reminder, statistics.">

<img src="readme/t-traps.png" width="100%" alt="Traps: levels after 500 include some where the marble can get stuck, about one in five. Undo gets you out. A switch in Settings replaces each one with a safe level under the same number.">

<img src="readme/t-stars.png" width="100%" alt="Stars: the three-star target is the best route the solver found. It is not always proven to be the shortest, so you may beat it.">

<a name="privacy"></a>

## <img src="readme/h-privacy.png" width="100%" alt="Privacy">

<img src="readme/t-privacy.png" width="100%" alt="No ads, analytics, tracking or accounts. The app cannot reach the internet, because it does not ask for that permission. These are the permissions it does ask for.">

<img src="readme/privacy.png" width="100%" alt="Permissions: vibrate, for the tap on a wall hit or level end. Notifications, for the daily reminder if turned on. Run at start-up and keep awake, used by the notification plugin.">

<a name="building"></a>

## <img src="readme/h-build.png" width="100%" alt="Building">

<img src="readme/t-build.png" width="100%" alt="You need Node 22 or later, and for the Android app JDK 21 and the Android SDK.">

```
git clone https://github.com/heapthread/birchroll
cd birchroll
npm install
npm test
npm run dev               # play in a browser at http://localhost:5173
npm run android:sync
cd android
./gradlew assembleDebug   # gradlew.bat on Windows
```

<img src="readme/t-apk.png" width="100%" alt="The APK is written to android/app/build/outputs/apk/debug/">

<img src="readme/t-levels.png" width="100%" alt="Levels: they are frozen in levels/pack.json, so a level number always means the same maze.">

```
npm run levels    # fill empty, rejected or edited places, then cut the files the app reads
npm run verify    # replay and check every level, and write levels/report.html
```

<img src="readme/t-viewer.png" width="100%" alt="While npm run dev is running, /tools/viewer.html?from=4200 shows levels a hundred at a time, where they can be rejected or edited by hand.">

<a name="repository-layout"></a>

## <img src="readme/h-layout.png" width="100%" alt="Repository layout">

<img src="readme/layout.png" width="100%" alt="Folders: core has the rules, app the screens, levels the level pack, public the icon and level files, tools the level builder, tests the tests, android the Capacitor shell, screenshots the pictures.">

<a name="licences"></a>

## <img src="readme/h-licences.png" width="100%" alt="Licences">

<a href="LICENSE"><img src="readme/link-gpl.png" width="100%" alt="Code: GNU GPL 3.0 or later"></a>

<a href="https://creativecommons.org/licenses/by-sa/4.0/"><img src="readme/link-cc.png" width="100%" alt="Levels, art and sounds: CC BY-SA 4.0"></a>

<a href="THIRD-PARTY-NOTICES.md"><img src="readme/link-notices.png" width="100%" alt="Fonts and libraries: third-party notices"></a>

<br>

<a href="https://github.com/heapthread"><img src="readme/end.png" width="100%" alt="Made by heapthread"></a>
