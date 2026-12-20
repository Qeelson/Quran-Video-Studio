# Quran Video Studio

A web workspace for creating Quran recitation videos with Arabic text, English translation, a reciter library, automatic generation and a detailed manual editor.

## Current starter
- Responsive studio dashboard and video preview
- User background-video upload and local preview
- Original footage audio defaults to 0% (muted)
- Reciter selection interface
- Surah selection and Arabic/English subtitle controls
- Manual subtitle styling and verse-timing workspace

## Important integration work
This first commit is the frontend foundation, not a finished video renderer. Automatic generation and export require a backend rendering service (for example FFmpeg), persistent media storage, Quran text/translation data, reliable verse timestamps, and licensed recitation audio. Reciter audio must not be redistributed until the provider's terms and permissions are confirmed. Quran text and translation must be checked against authoritative sources and their attribution requirements.

## Run locally
Open `index.html` in a modern browser. No build step is required for this initial frontend.

## Planned architecture
- Frontend: React/Next.js migration as the editor grows
- Rendering: FFmpeg worker service
- Data: Quran text, English translation and verse timing provider
- Storage: object storage for uploaded media and rendered exports
- Jobs: asynchronous render queue with progress reporting

## Roadmap
1. Connect verified Quran text and English translation.
2. Integrate a permitted reciter audio source and verse-level timestamps.
3. Build backend render jobs, preview generation and MP4 export.
4. Add timeline editing, subtitle timing, fonts, layout presets and project persistence.
