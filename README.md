# Quran Studio

A web workspace for creating Quran recitation videos with Arabic text, English translation, a reciter library, automatic generation and a detailed manual editor.

## How export works
The app renders on the device and saves MP4 where the browser supports it, otherwise WebM. One export is limited to 15 minutes and stops if the app leaves the screen. The `server/` FFmpeg renderer is optional and not used by the app. It listens on localhost unless `HOST` and `API_TOKEN` are set.

## Current starter
- Responsive studio dashboard and video preview
- User background-video upload and local preview
- Original footage audio defaults to 0% (muted)
- Reciter selection interface with verse-by-verse audio streaming preview
- Arabic and English verse preview advances as recitation audio plays
- Video canvas preview plays background footage together with the selected recitation
- Preview pause and resume controls
- Classic, minimal and cinematic subtitle preview styles
- Export applies selected subtitle visibility, colour, font sizing and style
- Original footage audio can be mixed at the selected volume; 0% remains the default
- Automatic video generation is the primary workflow: upload footage, choose a reciter and Surah, then generate without manually timing verses
- Automatic subtitle timing is calculated from measured audio-file durations; manual timing remains an optional advanced-editor override
- Pause, resume and stop controls for recitation preview
- Surah selection and Arabic/English subtitle controls
- Manual subtitle styling and editable per-verse start/end timing rows
- Timing drafts saved in the current browser per Surah
- Verse preview controls inside the manual timeline editor

## Important integration work
The automatic workflow is designed so users do not need to open the manual editor: choose footage, reciter, Surah and output format, then generate. The advanced editor remains optional. The browser frontend and initial FFmpeg backend are both present. The backend can accept uploaded footage, download and join selected verse recitation files, derive automatic subtitle timings from measured audio durations or use manual timings, burn Arabic and English subtitles, optionally mix original footage audio, and return an MP4 download. The browser also supports a recitation-aware video preview with pause and resume. This renderer is still an early single-process implementation and has not yet passed a complete real-media end-to-end test. It requires a running Node.js/FFmpeg environment; GitHub Pages alone cannot execute the renderer. Reciter audio must not be redistributed until the provider's terms and permissions are confirmed. Quran text and translation must be checked against authoritative sources and their attribution requirements.

## GitHub-first development

The canonical project and all source changes remain in this GitHub repository. No Railway migration or deployment is part of this workflow. GitHub Pages can publish the static interface, but it cannot run the Node.js API or FFmpeg process; rendering therefore requires running the included backend on a machine or compute environment when you are ready to generate MP4 files. The repository remains the source of truth either way.

A GitHub Actions workflow checks JavaScript syntax and verifies that the backend dependencies load on pushes and pull requests.

## Run locally

Requirements: Node.js 20+, FFmpeg, and fonts with Arabic glyph support (Noto Naskh Arabic is recommended).

```bash
npm install
npm start
```

Open `http://localhost:3000`. The API health check is `/api/health`.

The repository includes a Dockerfile that installs FFmpeg and Noto fonts. The current job registry and project metadata are in memory, and rendered files are stored in the container temporary directory; a restart clears them. This is not production-grade persistent project storage. This is an initial single-instance renderer, not yet a production distributed queue.

## Planned architecture
- Frontend: React/Next.js migration as the editor grows
- Rendering: FFmpeg worker service
- Data: Quran text, English translation and verse timing provider
- Storage: object storage for uploaded media and rendered exports
- Jobs: asynchronous render queue with progress reporting

## Roadmap
1. Validate Quran text and English translation against authoritative sources and preserve attribution.
2. Verify reciter editions, audio availability and permissions for public exports.
3. Run full end-to-end MP4 tests, including Arabic shaping, subtitle layout, video/audio duration and background-audio mixing.
4. Add persistent project storage, authenticated render jobs and a production render queue.


## GitHub Pages and on-device rendering

The frontend is being prepared for GitHub Pages. The first browser-local renderer records the video canvas and recitation audio with the browser MediaRecorder API and currently exports WebM. It does not require the Node.js backend for this local recording path. MP4 conversion, full manual timing support, robust mobile memory handling, and offline reciter audio caching are still future work. Device footage and exports are stored in the browser's IndexedDB and can be removed by clearing site data; users should keep backups.


## Riwayah-specific Arabic text

Quran Studio loads source-backed text and printed reading signs for the seven supported digital editions. Unsupported riwayat are never silently shown as Hafs; see [RIWAYAH_TEXT_SOURCES.md](./RIWAYAH_TEXT_SOURCES.md) for sources, limitations, the Khalaf Mushaf fallback and saktah handling.
