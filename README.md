# Quran Studio

Quran Studio is a device-first Quran reading and video creation app. The static website is published with GitHub Pages; video rendering, saved projects and user media run locally in the browser or Android app.

## Video creators

### Quran Video
- Select a reciter, Surah and ayah range.
- Preview recitation and subtitles together.
- The default subtitle window follows each actual recitation audio segment.
- Optional custom start/end overrides are stored separately for each reciter and Surah. Blank fields keep the real audio boundary.
- Preview and exported video use the same per-ayah timing rules.
- Manual timing controls are in the advanced editor.

### Dua Video and Azkar Video
- Both creators use the shared local preview and export engine.
- Attach one audio file to each Dua or remembrance. Audio files are saved locally on the device.
- Text without audio is split into readable screens and receives a display duration estimated from text length. The base duration remains adjustable.
- Azkar video repeat counts are adjustable per item and repeat both the audio and visual sequence with a 1/3, 2/3, 3/3-style counter. The recommended remembrance count remains separate.
- Saved background images and videos can be reused by the creators.
- Creator settings and generated videos are saved locally.

## Rendering and storage

- The browser records the video canvas on-device.
- MP4 is selected when the browser supports it; otherwise the export uses WebM.
- Individual exports are limited to 15 minutes.
- Keep the app open during rendering. Leaving the screen stops the export.
- Generated videos and user media are stored in the browser's IndexedDB on that device. Clearing site/app data can remove them; download important videos and keep backups.
- GitHub Pages cannot run the optional Node.js/FFmpeg server. The local browser renderer does not require that server.
- Reciter audio and background media must only be used in public exports when their usage terms permit it.

## Hifz and reading plans (Stage 2)

- Choose a Surah and ayah directly in Hifz, or use the ayah currently open in the Quran reader.
- Practise with hidden words and a reveal control, then save each ayah to your memorisation list.
- Muraja’ah builds a due and upcoming revision queue from saved ayahs. Mark a reviewed ayah memorised or needing another review.
- Successful reviews use spaced intervals of 1, 3, 7, 14 and 30 days.
- Start a 30-, 60- or 90-day Khatmah plan and log daily pages against the 604-page Madinah Mushaf reference.
- Hifz records and reading-plan progress are stored locally on the device.

## Phone features (Stage 3)

- Qibla direction uses the phone's location and orientation sensors. Location is requested only when the user opens the Qibla feature and taps Find Qibla. Coordinates are not saved by this feature.
- Daily Quran reading and Friday Surah Al-Kahf reminders use Android local notifications. Scheduled delivery requires notification permission and the Android app; browser-only reminders are not presented as reliable background notifications.
- Recitations can be downloaded one Surah at a time and stored locally by reciter and ayah. Saved audio can be played offline and removed from the device.
- Prayer Times are not included in Stage 3.

## Stage 4 · Ramadan Companion and Study Circles

- Set a personal Ramadan start date, Suhoor and Iftar times, then track fasting, the five daily prayers, Taraweeh and Quran pages.
- Create local study circles, add members, set weekly page goals and record member progress.
- Share or join a circle by exporting and importing its share code. Updates are device-local and are not live-synchronised; online accounts and cloud sync are not enabled in the GitHub Pages app.
- Timetable values are user-entered and are not calculated or verified prayer times.

## Android APK

The Android workflow creates a debug APK until all permanent signing secrets are configured. To enable repeatable signed release APKs:

1. Generate a release keystore and keep a secure backup. Do not commit it to this repository.
2. Add these four repository Actions secrets under **Settings → Secrets and variables → Actions**:
   - `ANDROID_KEYSTORE_BASE64`: the keystore file encoded as one Base64 string.
   - `ANDROID_KEYSTORE_PASSWORD`: the keystore password.
   - `ANDROID_KEY_ALIAS`: the key alias.
   - `ANDROID_KEY_PASSWORD`: the key password.
3. Push a change or run **Build Android APK** manually. When all four secrets are present, the workflow builds and publishes the signed release APK and increments Android versionCode/versionName for updates. If they are missing, it builds a debug APK.

Example keystore creation command:

```bash
keytool -genkeypair -v -keystore quran-studio-release.jks -alias quran-studio -keyalg RSA -keysize 2048 -validity 10000
```

To encode the keystore on Linux:

```bash
base64 -w 0 quran-studio-release.jks
```

On macOS, use `base64 quran-studio-release.jks`. On PowerShell, use:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("quran-studio-release.jks"))
```

**Important:** keep the same keystore and passwords for every future release. Losing the key prevents signing compatible updates. Moving from a previously installed debug APK to the release-signed APK requires uninstalling the debug app first; uninstalling can erase locally saved projects and media. Download important videos before that one-time switch.

## Local development

Requirements: Node.js 20+.

```bash
npm install
npm start
```

Open `http://localhost:3000`. The optional backend health check is `/api/health`. FFmpeg is required only for the optional server-side renderer.

## Validation

GitHub Actions checks JavaScript syntax, local asset references, Android asset inclusion, service-worker cache references, the shared Dua/Azkar renderer, local project refresh and audio-based subtitle timing.

Real media playback, browser codec support, IndexedDB persistence and Android hardware behaviour still require testing on supported browsers and a physical Android device. A passing GitHub Actions run does not replace those device tests.

## Quran text and riwayah

Quran Studio must not silently substitute one riwayah's text for another. Unsupported text editions should remain clearly marked and use an appropriate verified Mushaf source. Quran text, translations, recitations and tafsir require source attribution and permission checks before redistribution.


## Stage 5 · Final integration and verification

Stage 5 is the final roadmap stage. It is an integration and release-readiness pass, not another feature module or a seventh stage.

### Repository and build verification
- Verify the core Quran reader, Quran data, local storage and all completed feature groups work together.
- Verify Stage 1–4 navigation, home shortcuts, page titles, Android asset inclusion and service-worker offline cache entries.
- Verify Repeat Ayah and Repeat Surah are available in the player and handled by the reader.
- Run the complete static validation workflow and Android build workflow. A successful syntax check alone is not proof of device behaviour.
- Recheck Stage 0 and Stage 1 in this final pass, as previously deferred. Do not treat their earlier implementation checks as a substitute for this final review.

### Required hands-on verification before release
- Core Quran: open a Surah, navigate ayahs, play and pause recitation, switch reciters, and confirm the displayed text and audio remain aligned.
- Stage 1: verify saved ayahs, Juz navigation, daily ayah, tasbih, reading streak rules and the player sleep timer.
- Stage 2: hide and reveal words, save a memorisation item, mark it for review, confirm due reviews and log Khatmah pages.
- Stage 3: verify Qibla location and compass behaviour, Android notification permission and scheduled delivery, and offline audio download, playback and deletion.
- Stage 4: save Ramadan settings and daily tracking, create a Study Circle, add members, record progress, export a share code and import it on another device.
- Verify navigation between every major screen, local data persistence after closing/reopening, service-worker updates and responsive layouts on a supported phone.

### Release gate
Do not merge the stacked feature branches or publish a release until the validation workflow passes, the Android build is checked, and the hands-on browser/Android tests above are recorded as passed. Any failed test must be fixed and rerun before release. Study Circles remain device-local with share-code transfer; live cloud synchronisation is not part of the current implementation. Prayer Times, Tafsir/Quran understanding and playback speed remain excluded.


## Android device and OS compatibility

- The Android package is built as one APK for the Android API range supported by the pinned Capacitor Android major version; separate APKs are not required for every Android release.
- The app web layout uses the viewport safe-area insets for display cutouts/status bars and gesture-navigation areas, responsive sizing for narrow and landscape screens, and larger touch targets on touch-first devices.
- The viewport keeps user zoom available and asks modern Android WebViews to resize content when the keyboard opens.
- The APK workflow currently provisions the Android project during CI, so generated Gradle and Manifest files are not committed to this web repository.
- Automated CSS/viewport checks and a successful APK build do not replace hands-on tests across Android OS versions and device manufacturers. Release checks must include gesture navigation, three-button navigation, display cutouts, keyboard resize, rotation, font/display scaling, and top-edge controls.


### Android top-edge and Quran toolbar fix

- The generated Android MainActivity opts out of edge-to-edge content under system bars, so the WebView starts below the status bar and camera cutout instead of allowing reader controls to sit behind them.
- Status and navigation bars use the app's dark background and light system icons.
- The Quran reader sticky toolbar respects the browser safe-area top inset and its Surah selector, Read/Listen controls and reader options have larger touch targets on phones.
- This preserves the existing layout while addressing top-edge overlap. Verify on real devices with gesture and three-button navigation before release.


## Mushaf page reading

- Mushaf View now presents one Madani page at a time using the page numbers supplied by the selected verified Quran text.
- Use Previous and Next controls, swipe left or up for the next page, and swipe right or down for the previous page.
- Page navigation follows the adjacent Surah when the current Surah's first or last page is reached.
- Translation View remains available and the existing audio player and reciter controls are preserved.
- The current page is typeset from the verified digital Quran text in a Mushaf-style frame; it is not yet a scanned facsimile image of the printed page. Exact scanned-page assets require a verified source and redistribution permission.
