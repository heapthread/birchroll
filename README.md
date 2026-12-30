<div align="center">

<img src="public/icon.svg" width="112" alt="Birchroll icon">

# Birchroll

A marble-painting maze puzzle for Android, with no ads, no accounts and no internet permission.

[![License: GPL 3.0 or later](https://img.shields.io/badge/license-GPL%203.0%2B-2457b5?style=flat-square)](LICENSE)
[![Platform: Android 8+](https://img.shields.io/badge/platform-Android%208%2B-a67747?style=flat-square)](#-install)
[![Release](https://img.shields.io/github/v/release/heapthread/birchroll?style=flat-square&color=d9432f)](https://github.com/heapthread/birchroll/releases/latest)

[**Download the APK**](https://github.com/heapthread/birchroll/releases/latest) &nbsp;•&nbsp; [What is in it](#-what-is-in-it) &nbsp;•&nbsp; [Privacy](#-privacy) &nbsp;•&nbsp; [Building](#-building)

<br>

<img src="screenshots/play.gif" width="260" alt="The marble rolling through a maze and painting it">

</div>

## 🔴 How to play

Swipe, and the marble rolls until it meets a wall. Every tile it passes over is painted.
Paint the whole floor to finish the level.

## 🔴 Screenshots

| Home | A level | Coin level | Shop |
| :---: | :---: | :---: | :---: |
| <img src="screenshots/home.png" width="200" alt="Home screen"> | <img src="screenshots/level.png" width="200" alt="Level 130, partly painted"> | <img src="screenshots/coin.png" width="200" alt="A coin level"> | <img src="screenshots/shop.png" width="200" alt="Ball skins in the shop"> |

## 🔴 Overview

| | |
| :-- | :-- |
| **Levels** | 10,000, plus 1,000 coin levels: one after every tenth level. |
| **Price** | Free. No ads and no purchases. |
| **Offline** | Everything is in the app. It asks for no internet permission. |
| **Progress** | Saved on the phone, with automatic copies and backup files you can export and import. |
| **Source** | TypeScript drawing on a canvas, packaged for Android with Capacitor. |

## 🔴 Install

**Android 8 or later.**

1. Download the APK from the [latest release](https://github.com/heapthread/birchroll/releases/latest).
2. Open it on the phone. Android asks you to allow installs from your browser.

The release notes list the SHA-256 of the APK and of the signing certificate.

Uninstalling removes your progress. To keep it, first use **Settings → Backup** to export a
backup file.

## 🔴 What is in it

<table>
<tr>
<td width="50%" valign="top">

**Puzzles**

- A solver has finished every level
- No two mazes are alike, even rotated or mirrored
- Up to three stars for finishing in few moves
- Free, unlimited undo and restart

</td>
<td width="50%" valign="top">

**Rewards**

- Coins come only from playing
- 14 ball skins and 9 board themes in the shop
- Try a skin or theme before you buy it
- Three daily goals and a seven-day login reward

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Comfort**

- Light and dark, or follow the phone
- Reduced motion
- Patterns on walls and paint for colour-blind players
- Separate switches for sound and vibration

</td>
<td width="50%" valign="top">

**Your choice**

- Traps can be turned off
- The screen after each level can be turned off
- One daily reminder, off unless you turn it on
- Statistics, and a way to reset progress

</td>
</tr>
</table>

### Traps

Levels after 500 include some where the marble can get stuck, about one in five. Undo gets
you out. If you would rather not meet them, a switch in Settings replaces each one with a
safe level under the same number.

### Stars

The three-star target is the best route the solver found. It is not always proven to be the
shortest, so you may beat it.

## 🔴 Privacy

Birchroll has no ads, analytics, tracking or accounts. It cannot reach the internet, because
it does not ask Android for that permission. These are the permissions it does ask for:

| Permission | Why |
| :-- | :-- |
| Vibrate | The tap you feel when the marble hits a wall or a level ends. |
| Notifications | The daily reminder, only if you turn it on. |
| Run at start-up, keep awake | Used by the notification plugin to deliver that reminder. |

## 🔴 Building

You need Node 22 or later. For the Android app you also need JDK 21 and the Android SDK.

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

The APK is written to `android/app/build/outputs/apk/debug/`.

### Levels

The levels are frozen in `levels/pack.json`, so a level number always means the same maze.

```
npm run levels    # fill empty, rejected or edited places, then cut the files the app reads
npm run verify    # replay and check every level, and write levels/report.html
```

While `npm run dev` is running, `/tools/viewer.html?from=4200` shows levels a hundred at a
time, where they can be rejected or edited by hand.

## 🔴 Repository layout

```
birchroll/
├── core/          rules, solver, generator, saving and daily goals, with no drawing
├── app/           screens, canvas drawing and sound
├── levels/        the frozen level pack and the hand-made levels
├── public/        icon and the level files the app reads
├── tools/         level builder, checker and viewer
├── tests/         tests for the rules, levels, saves and daily goals
├── android/       the Capacitor shell
└── screenshots/   the pictures on this page
```

## 🔴 Licences

Code is released under the [GNU GPL 3.0 or later](LICENSE). Levels, art and sounds are
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Fonts and libraries are
listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

<div align="center">

<br>

🔴

<sub>Made by <a href="https://github.com/heapthread">heapthread</a></sub>

</div>
