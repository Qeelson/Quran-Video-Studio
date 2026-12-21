# Quran Video Studio

A web workspace for creating Quran recitation videos with Arabic text, English translation, a reciter library, automatic generation and a detailed manual editor.

## Current starter
- Responsive studio dashboard and video preview
- User background-video upload and local preview
- Original footage audio defaults to 0% (muted)
- Reciter selection interface with verse-by-verse audio streaming preview
- Arabic and English verse preview advances as recitation audio plays
- Pause, resume and stop controls for recitation preview
- Surah selection and Arabic/English subtitle controls
- Manual subtitle styling and editable per-verse start/end timing rows
- Timing drafts saved in the current browser per Surah
- Verse preview controls inside the manual timeline editor

## Important integration work
The browser frontend and initial FFmpeg backend are now both present. The renderer is still an early single-process implementation and needs end-to-end testing before it should be relied on for finished videos. The browser can now request reciter audio URLs from AlQuran Cloud and stream them one verse at a time for preview. This does not yet create a combined recitation file or an MP4. Automatic generation and export require a backend rendering service (for example FFmpeg), persistent media storage, reliable verse timestamps, and documented permission for the intended use of each recitation. Reciter audio must not be redistributed until the provider's terms and permissions are confirmed. Quran text and translation must be checked against authoritative sources and their attribution requirements.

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
1. Connect verified Quran text and English translation.
2. Complete reciter edition validation and document audio-use permissions; integrate a trusted verse-level timing source.
3. Harden the FFmpeg render service with persistent storage, authenticated jobs, reliable verse timing data and production queue workers.
4. Expand project persistence and connect editor timing data to the render-job API.
