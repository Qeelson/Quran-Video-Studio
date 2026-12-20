# Rendering service (next backend milestone)

The browser-only starter cannot reliably render long, high-resolution videos. The production service should accept an uploaded background, a verified recitation asset, verse text and timing data, then render asynchronously with FFmpeg.

## Required API contract
- `POST /api/projects`: create a project and return an ID.
- `POST /api/projects/:id/background`: upload background footage.
- `POST /api/projects/:id/render`: validate source media, audio, subtitle data and output settings; enqueue a render job.
- `GET /api/jobs/:id`: return queued/running/complete/failed status and progress.
- `GET /api/jobs/:id/download`: provide the completed MP4 after authorization.

## Rendering requirements
- Always mute source footage by default; mix only explicitly selected audio tracks.
- Use FFmpeg filters for scaling, cropping, looping and subtitle compositing.
- Preserve Arabic shaping and right-to-left layout. Test fonts with Quranic diacritics and ligatures.
- Use verse-level timestamps from a trusted source. Never estimate verse boundaries from equal divisions.
- Keep uploaded assets private and delete temporary files after the configured retention period.
- Validate file type, duration, size and media metadata. Run FFmpeg in an isolated worker with resource limits.
- Report render progress and errors to the client.

## Release gate
Do not enable public export until Quran text, translation attribution, recitation audio licensing and timestamp provenance are documented for every supported edition.
