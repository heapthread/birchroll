# Birchroll

A marble puzzle for Android. Swipe, the marble rolls until it meets a wall, and every tile
it passes over is painted. Paint the whole floor to finish the level.

No ads, accounts, tracking or purchases. It works offline and asks for no network permission.

| Home | A level | Coin level | Shop |
| --- | --- | --- | --- |
| ![Home](screenshots/home.png) | ![A level](screenshots/level.png) | ![Coin level](screenshots/coin.png) | ![Shop](screenshots/shop.png) |

![Gameplay](screenshots/play.gif)

## What is in it

- 10,000 levels, each solved by the build's own solver, no two alike even when rotated or
  mirrored. A 3-star target is the best route the solver found, which is not always proven
  to be the shortest.
- 1,000 coin levels, one after every tenth level.
- Ball skins and themes bought with coins that are only earned by playing.
- Daily goals and a login reward, worked out on the phone.
- Progress saved on the phone, with automatic copies and backup files.
- Light and dark, reduced motion, and patterns for colour-blind players.

Levels after 500 include some where the marble can get stuck. Settings has a switch that
replaces them with safe ones.

## Build

You need Node 22 or later. For the Android app also a JDK 21 and the Android SDK.

```
npm install
npm test
npm run dev            # play in a browser at http://localhost:5173
npm run android:sync
cd android
./gradlew assembleDebug   # gradlew.bat on Windows
```

The APK is written to `android/app/build/outputs/apk/debug/`.

## Levels

The levels are frozen in `levels/pack.json`, so a level number always means the same maze.

```
npm run levels    # fill empty, rejected or edited places, then cut the files the app reads
npm run verify    # replay and check every level, and write levels/report.html
```

While `npm run dev` is running, `/tools/viewer.html?from=4200` shows levels a hundred at a
time, where they can be rejected or edited by hand.

## Layout

| Folder | Holds |
| --- | --- |
| `core/` | Rules, solver, generator, saving and daily goals, with no drawing |
| `app/` | Screens, canvas drawing and sound |
| `tools/` | Level builder, checker and viewer |
| `android/` | The Capacitor shell |

## Licences

Code: [GNU GPL 3.0 or later](LICENSE). Levels, art and sounds: CC BY-SA 4.0
(<https://creativecommons.org/licenses/by-sa/4.0/>). Fonts and libraries are listed in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
