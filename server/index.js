const express = require('express');
const multer = require('multer');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(os.tmpdir(), 'quran-video-studio');
const projects = new Map();
const jobs = new Map();
const MAX_VIDEO_BYTES = 512 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const ALLOWED_AUDIO_HOSTS = new Set(['cdn.islamic.network', 'everyayah.com', 'cdn.alquran.cloud']);

fs.mkdirSync(ROOT, { recursive: true });
app.use(express.json({ limit: '4mb' }));
const HOST = process.env.HOST || '127.0.0.1';
const TOKEN = process.env.API_TOKEN || '';
if (!TOKEN && HOST !== '127.0.0.1') throw new Error('Set API_TOKEN before listening on a public address.');
const hits = new Map();
app.use('/api', (req, res, next) => {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter(time => now - time < 60000);
  recent.push(now);
  hits.set(req.ip, recent);
  if (recent.length > 120) return res.status(429).json({ error: 'Too many requests.' });
  if (TOKEN && req.path !== '/health' && req.get('authorization') !== 'Bearer ' + TOKEN) return res.status(401).json({ error: 'Unauthorized.' });
  next();
});
setInterval(() => {
  const cutoff = Date.now() - 6 * 3600000;
  for (const name of fs.readdirSync(ROOT)) {
    const file = path.join(ROOT, name);
    if (fs.statSync(file).mtimeMs < cutoff) fs.rmSync(file, { recursive: true, force: true });
  }
  for (const map of [jobs, projects]) for (const [id, item] of map) if (Date.parse(item.createdAt) < cutoff) map.delete(id);
  hits.clear();
}, 3600000).unref();

const upload = multer({
  dest: ROOT,
  limits: { fileSize: MAX_VIDEO_BYTES },
  fileFilter(req, file, cb) {
    const allowed = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];
    cb(allowed.includes(file.mimetype) ? null : new Error('Unsupported video type.'), allowed.includes(file.mimetype));
  }
});

const makeId = () => crypto.randomBytes(12).toString('hex');
function getProject(projectId) {
  const item = projects.get(projectId);
  if (!item) throw Object.assign(new Error('Project not found.'), { status: 404 });
  return item;
}
function subtitleText(value) {
  return String(value || '').replace(/[\\{}]/g, ' ').replace(/[\r\n]+/g, ' ').trim();
}
function assTime(seconds) {
  const centiseconds = Math.max(0, Math.round(seconds * 100));
  const h = Math.floor(centiseconds / 360000);
  const m = Math.floor((centiseconds % 360000) / 6000);
  const s = Math.floor((centiseconds % 6000) / 100);
  const cs = centiseconds % 100;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
}
function assText(value) {
  return subtitleText(value).replace(/\\/g, '\\\\').replace(/[{}]/g, '');
}
function srtTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rest = ms % 1000;
  return [h, m, s].map(n => String(n).padStart(2, '0')).join(':') + ',' + String(rest).padStart(3, '0');
}
function probeHasAudio(file) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFPROBE_PATH || 'ffprobe', [
      '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=index', '-of', 'csv=p=0', file
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk.toString(); });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve(Boolean(output.trim())) : reject(new Error('Could not inspect background audio.')));
  });
}
function probeDuration(file) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFPROBE_PATH || 'ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk.toString(); });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-2000); });
    child.once('error', reject);
    child.once('close', code => {
      const duration = Number(stdout.trim());
      if (code !== 0 || !Number.isFinite(duration) || duration <= 0) {
        reject(new Error('Could not read verse audio duration: ' + stderr));
      } else resolve(duration);
    });
  });
}
function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-8000); });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error('FFmpeg exited with code ' + code + ': ' + stderr.slice(-1800))));
  });
}
async function downloadAudio(url, destination) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !ALLOWED_AUDIO_HOSTS.has(parsed.hostname)) {
    throw new Error('Audio URL is not from an approved HTTPS host.');
  }
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(120000) });
  if (!response.ok || !response.body) throw new Error('Audio download failed (HTTP ' + response.status + ').');
  const length = Number(response.headers.get('content-length') || 0);
  if (length > MAX_AUDIO_BYTES) throw new Error('An audio verse exceeds the 25 MB limit.');
  let received = 0;
  const limiter = new (require('node:stream').Transform)({
    transform(chunk, encoding, callback) {
      received += chunk.length;
      callback(received > MAX_AUDIO_BYTES ? new Error('An audio verse exceeds the 25 MB limit.') : null, chunk);
    }
  });
  await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(destination));
}
app.use('/fonts', express.static(path.join(__dirname, '..', 'fonts')));
app.use('/assets', express.static(path.join(__dirname, '..', 'assets')));
app.get(['/', '/:file'], (req, res, next) => {
  const file = req.params.file || 'index.html';
  if (!/^[\w-]+\.(html|js|css|svg|webmanifest)$/.test(file)) return next();
  res.sendFile(file, { root: path.join(__dirname, '..') }, error => { if (error) next(); });
});
app.get('/api/health', (req, res) => {
  res.json({ ok: true, renderer: 'ffmpeg', projects: projects.size, jobs: jobs.size });
});
app.post('/api/projects', (req, res) => {
  const projectId = makeId();
  projects.set(projectId, { id: projectId, createdAt: new Date().toISOString(), background: null });
  res.status(201).json({ id: projectId });
});
app.post('/api/projects/:id/background', upload.single('video'), (req, res) => {
  try {
    const item = getProject(req.params.id);
    if (!req.file) return res.status(400).json({ error: 'Upload a video file.' });
    if (item.background) fs.rmSync(item.background, { force: true });
    const extension = path.extname(req.file.originalname || '').toLowerCase();
    const target = path.join(ROOT, item.id + '-background' + (['.mp4', '.mov', '.webm', '.mkv'].includes(extension) ? extension : '.mp4'));
    fs.renameSync(req.file.path, target);
    item.background = target;
    res.json({ ok: true, filename: path.basename(target), size: req.file.size });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});
app.post('/api/projects/:id/render', async (req, res) => {
  try {
    const item = getProject(req.params.id);
    if (!item.background || !fs.existsSync(item.background)) return res.status(400).json({ error: 'Upload background footage first.' });
    const body = req.body || {};
    const audioUrls = Array.isArray(body.audioUrls) ? body.audioUrls : [];
    const verses = body.verses;
    if (!Array.isArray(verses) || verses.length < 1 || verses.length > 300) return res.status(400).json({ error: 'Provide between 1 and 300 verse subtitle entries.' });
    if (audioUrls.length !== verses.length) return res.status(400).json({ error: 'There must be one recitation audio track for each verse.' });
    const timingMode = body.timingMode === 'manual' ? 'manual' : 'audio';
    let previousEnd = 0;
    for (let i = 0; i < verses.length; i++) {
      const verse = verses[i];
      if (timingMode === 'manual') {
        if (!Number.isFinite(verse.start) || !Number.isFinite(verse.end) || verse.start < 0 || verse.end <= verse.start || verse.start < previousEnd) {
          return res.status(400).json({ error: 'Verse timings must be valid, ordered and non-overlapping.' });
        }
        previousEnd = verse.end;
      }
      if (!subtitleText(verse.arabic) || !subtitleText(verse.english)) return res.status(400).json({ error: 'Each verse needs Arabic and English text.' });
      const parsed = new URL(String(audioUrls[i]));
      if (parsed.protocol !== 'https:' || !ALLOWED_AUDIO_HOSTS.has(parsed.hostname)) return res.status(400).json({ error: 'A recitation URL is not from an approved HTTPS host.' });
    }

    if ([...jobs.values()].some(job => job.status === 'queued' || job.status === 'running')) return res.status(429).json({ error: 'A render is already running. Try again shortly.' });
    const jobId = makeId();
    const directory = path.join(ROOT, jobId);
    fs.mkdirSync(directory, { recursive: true });
    const output = path.join(directory, 'quran-video.mp4');
    const audioOutput = path.join(directory, 'recitation.mp3');
    const subtitleFile = path.join(directory, 'subtitles.ass');
    const job = { id: jobId, status: 'queued', progress: 0, createdAt: new Date().toISOString() };
    jobs.set(jobId, job);
    res.status(202).json({ jobId, status: job.status });

    (async () => {
      job.status = 'running';
      try {
        const audioParts = [];
        const audioDurations = [];
        for (let i = 0; i < audioUrls.length; i++) {
          const part = path.join(directory, 'verse-' + String(i + 1).padStart(3, '0') + '.mp3');
          await downloadAudio(String(audioUrls[i]), part);
          audioParts.push(part);
          if (timingMode === 'audio') audioDurations.push(await probeDuration(part));
          job.progress = Math.round(((i + 1) / audioUrls.length) * 35);
        }
        const renderVerses = timingMode === 'audio'
          ? verses.map((verse, index) => {
              const start = audioDurations.slice(0, index).reduce((sum, duration) => sum + duration, 0);
              return { ...verse, start, end: start + audioDurations[index] };
            })
          : verses;
        const concatFile = path.join(directory, 'audio-list.txt');
        const concatLines = audioParts.map(file => "file '" + file.replace(/'/g, "'\\''") + "'").join('\n');
        fs.writeFileSync(concatFile, concatLines + '\n', 'utf8');
        await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', concatFile, '-vn', '-c:a', 'libmp3lame', '-q:a', '3', audioOutput]);

        const subtitleStyle = ['classic', 'minimal', 'cinematic'].includes(body.subtitleStyle) ? body.subtitleStyle : 'classic';
        const arabicSize = Math.min(64, Math.max(20, Number(body.arabicFontSize) || 38));
        const englishSize = Math.min(36, Math.max(10, Number(body.englishFontSize) || 16));
        const primary = /^#[0-9a-fA-F]{6}$/.test(body.textColor) ? body.textColor : '#FFFFFF';
        const rgb = primary.slice(1);
        const assColor = '&H00' + rgb.match(/../g).reverse().join('').toUpperCase();
        const outline = subtitleStyle === 'minimal' ? 1 : subtitleStyle === 'cinematic' ? 3 : 2;
        const aspectRatio = body.aspectRatio === 'portrait' ? 'portrait' : 'landscape';
        const width = aspectRatio === 'portrait' ? 1080 : 1920;
        const height = aspectRatio === 'portrait' ? 1920 : 1080;
        const position = ['Lower centre', 'Centre', 'Upper centre'].includes(body.subtitlePosition) ? body.subtitlePosition : 'Lower centre';
        const alignment = position === 'Centre' ? 5 : position === 'Upper centre' ? 8 : 2;
        const arabicMargin = position === 'Upper centre' ? 150 : position === 'Centre' ? 35 : 82;
        const englishMargin = position === 'Upper centre' ? 75 : position === 'Centre' ? 90 : 38;
        const showArabic = body.showArabic !== false;
        const showEnglish = body.showEnglish !== false;
        if (!showArabic && !showEnglish) throw new Error('Enable Arabic text, English translation, or both before exporting.');
        const assHeader = [
          '[Script Info]', 'Title: Quran Video Studio', 'ScriptType: v4.00+', 'WrapStyle: 0',
          'ScaledBorderAndShadow: yes', 'PlayResX: ' + width, 'PlayResY: ' + height, '',
          '[V4+ Styles]',
          'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
          'Style: Arabic,Noto Naskh Arabic,' + arabicSize + ',' + assColor + ',&H000000FF,&H80000000,&H64000000,0,0,0,0,100,100,0,0,1,' + outline + ',1,' + alignment + ',60,60,' + arabicMargin + ',1',
          'Style: English,Noto Sans,' + englishSize + ',' + assColor + ',&H000000FF,&H80000000,&H64000000,0,0,0,0,100,100,0,0,1,' + outline + ',1,' + alignment + ',80,80,' + englishMargin + ',1',
          '', '[Events]',
          'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
        ];
        const assEvents = [];
        renderVerses.forEach(verse => {
          // One event for both languages, so they stack and never overlap.
          const parts = [];
          if (showArabic) parts.push(assText(verse.arabic));
          if (showEnglish) parts.push((showArabic ? '{\\rEnglish}' : '') + assText(verse.english));
          assEvents.push('Dialogue: 0,' + assTime(verse.start) + ',' + assTime(verse.end) + ',' + (showArabic ? 'Arabic' : 'English') + ',,0,0,0,,' + parts.join('\\N'));
        });
        fs.writeFileSync(subtitleFile, assHeader.concat(assEvents).join('\n') + '\n', 'utf8');
        const subtitleFilterPath = subtitleFile.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
        const filter = "scale=" + width + ":" + height + ":force_original_aspect_ratio=increase,crop=" + width + ":" + height + ",setsar=1,subtitles='" + subtitleFilterPath + "'";
        const sourceVolume = Math.min(1, Math.max(0, Number(body.sourceVolume) || 0));
        const backgroundHasAudio = sourceVolume > 0 && await probeHasAudio(item.background);
        const total = await probeDuration(audioOutput);
        const ffmpegArgs = ['-y', '-stream_loop', '-1', '-i', item.background, '-i', audioOutput, '-map', '0:v:0', '-vf', filter];
        if (backgroundHasAudio) {
          ffmpegArgs.push('-filter_complex', '[0:a:0]volume=' + sourceVolume.toFixed(2) + '[bg];[1:a:0][bg]amix=inputs=2:duration=first:normalize=0[aout]', '-map', '[aout]');
        } else {
          ffmpegArgs.push('-map', '1:a:0');
        }
        ffmpegArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-c:a', 'aac', '-b:a', '192k', '-t', String(total), '-movflags', '+faststart', output);
        await runFfmpeg(ffmpegArgs);
        job.status = 'complete';
        job.progress = 100;
        job.timingMode = timingMode;
        job.duration = renderVerses[renderVerses.length - 1].end;
        job.output = output;
        job.downloadUrl = '/api/jobs/' + jobId + '/download';
      } catch (error) {
        job.status = 'failed';
        job.error = error.message;
      }
    })();
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message || 'Render request failed.' });
  }
});
app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  res.json({ id: job.id, status: job.status, progress: job.progress, timingMode: job.timingMode, error: job.error, downloadUrl: job.downloadUrl });
});
app.get('/api/jobs/:id/download', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'complete' || !job.output || !fs.existsSync(job.output)) return res.status(404).json({ error: 'Rendered video is not ready.' });
  res.download(job.output, 'quran-video.mp4');
});
app.use((error, req, res, next) => {
  res.status(error.status || 400).json({ error: error.message || 'Request failed.' });
});
app.listen(PORT, HOST, () => console.log('Quran Video Studio API listening on port ' + PORT));
