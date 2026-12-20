const express=require('express');
const multer=require('multer');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');

const app=express();
const PORT=process.env.PORT||3000;
const ROOT=path.join(os.tmpdir(),'quran-video-studio');
const projects=new Map();
const jobs=new Map();
fs.mkdirSync(ROOT,{recursive:true});
app.use(express.json({limit:'4mb'}));
app.use(express.static(path.join(__dirname,'..')));
const upload=multer({dest:ROOT,limits:{fileSize:1024*1024*1024},fileFilter:(req,file,cb)=>{
  const ok=['video/mp4','video/quicktime','video/webm','video/x-matroska'].includes(file.mimetype);
  cb(ok?null:new Error('Unsupported video type'),ok);
}});
function id(){return crypto.randomBytes(12).toString('hex')}
function project(id){const p=projects.get(id);if(!p)throw Object.assign(new Error('Project not found'),{status:404});return p}
function safeText(s){return String(s||'').replace(/[\\{}]/g,' ').replace(/\s+/g,' ').trim()}
function srtTime(sec){const ms=Math.max(0,Math.round(sec*1000));const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),r=ms%1000;return [h,m,s].map(n=>String(n).padStart(2,'0')).join(':')+','+String(r).padStart(3,'0')}
app.get('/api/health',(req,res)=>res.json({ok:true,renderer:'ffmpeg',projects:projects.size,jobs:jobs.size}));
app.post('/api/projects',(req,res)=>{const projectId=id();projects.set(projectId,{id:projectId,createdAt:new Date().toISOString(),background:null});res.status(201).json({id:projectId})});
app.post('/api/projects/:id/background',upload.single('video'),(req,res)=>{try{const p=project(req.params.id);if(!req.file)return res.status(400).json({error:'Upload a video file.'});if(p.background)fs.rmSync(p.background,{force:true});const target=path.join(ROOT,p.id+'-background'+path.extname(req.file.originalname||'.mp4'));fs.renameSync(req.file.path,target);p.background=target;res.json({ok:true,filename:path.basename(target),size:req.file.size})}catch(e){res.status(e.status||400).json({error:e.message})}});
app.post('/api/projects/:id/render',async(req,res)=>{
 try{
  const p=project(req.params.id);if(!p.background||!fs.existsSync(p.background))return res.status(400).json({error:'Upload background footage first.'});
  const body=req.body||{};const audioUrls=Array.isArray(body.audioUrls)?body.audioUrls.map(String):[String(body.audioUrl||'')];if(!audioUrls.length||audioUrls.length>300)return res.status(400).json({error:'Provide recitation audio URLs for the selected verses.'});for(const url of audioUrls){let parsed;try{parsed=new URL(url)}catch{return res.status(400).json({error:'A valid recitation audio URL is required.'})}if(parsed.protocol!=='https:'||!['cdn.islamic.network','everyayah.com','cdn.alquran.cloud'].includes(parsed.hostname))return res.status(400).json({error:'Audio host is not on the approved source list.'})}
  const verses=body.verses;if(!Array.isArray(verses)||!verses.length||verses.length>300)return res.status(400).json({error:'Provide 1 to 300 verse subtitle entries.'});
  let previous=0;for(const v of verses){if(!Number.isFinite(v.start)||!Number.isFinite(v.end)||v.start<0||v.end<=v.start||v.start<previous)return res.status(400).json({error:'Verse timings must be positive, ordered and non-overlapping.'});if(!safeText(v.arabic)||!safeText(v.english))return res.status(400).json({error:'Each verse needs Arabic and English text.'});previous=v.end}
  const jobId=id(),dir=path.join(ROOT,jobId);fs.mkdirSync(dir);const output=path.join(dir,'quran-video.mp4'),audio=path.join(dir,'recitation.mp3'),subtitle=path.join(dir,'subtitles.srt');
  jobs.set(jobId,{id:jobId,status:'queued',progress:0,createdAt:new Date().toISOString()});
  res.status(202).json({jobId,status:'queued'});
  (async()=>{
   const job=jobs.get(jobId);job.status='running';
   try{
    const parts=[];for(let i=0;i<audioUrls.length;i++){const response=await fetch(audioUrls[i],{signal:AbortSignal.timeout(120000)});if(!response.ok)throw new Error('Recitation audio download failed: '+response.status);const part=path.join(dir,'part-'+String(i).padStart(4,'0')+'.mp3');fs.writeFileSync(part,Buffer.from(await response.arrayBuffer()));parts.push(part)}const concat=path.join(dir,'audio-list.txt');fs.writeFileSync(concat,parts.map(file=>\"file '\"+file.replace(/'/g,\"'\\\\''\")+\"'\").join('\\n'));await new Promise((resolve,reject)=>{const ff=spawn(process.env.FFMPEG_PATH||'ffmpeg',['-y','-f','concat','-safe','0','-i',concat,'-c','copy',audio]);ff.on('error',reject);ff.on('close',code=>code===0?resolve():reject(new Error('Could not join verse audio files.'))) });
    let srt='',n=1;for(const v of verses){srt+=n+++'\n'+srtTime(v.start)+' --> '+srtTime(v.end)+'\n'+safeText(v.arabic)+'\n'+safeText(v.english)+'\n\n'}fs.writeFileSync(subtitle,srt,'utf8');
    const args=['-y','-i',p.background,'-i',audio,'-vf',`subtitles='${subtitle.replace(/'/g,"\\\\'")}'`,'-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','veryfast','-crf','21','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',output];
    await new Promise((resolve,reject)=>{const ff=spawn(process.env.FFMPEG_PATH||'ffmpeg',args);let err='';ff.stderr.on('data',d=>{err=(err+d.toString()).slice(-6000)});ff.on('error',reject);ff.on('close',code=>code===0?resolve():reject(new Error('FFmpeg failed: '+err.slice(-1200))))});
    job.status='complete';job.progress=100;job.output=output;job.downloadUrl='/api/jobs/'+jobId+'/download';
   }catch(e){job.status='failed';job.error=e.message}
  })();
 }catch(e){res.status(e.status||400).json({error:e.message})}
});
app.get('/api/jobs/:id',(req,res)=>{const job=jobs.get(req.params.id);if(!job)return res.status(404).json({error:'Job not found'});res.json({id:job.id,status:job.status,progress:job.progress,error:job.error,downloadUrl:job.downloadUrl})});
app.get('/api/jobs/:id/download',(req,res)=>{const job=jobs.get(req.params.id);if(!job||job.status!=='complete'||!job.output)return res.status(404).json({error:'Rendered video is not ready.'});res.download(job.output,'quran-video.mp4')});
app.use((err,req,res,next)=>res.status(400).json({error:err.message||'Request failed'}));
app.listen(PORT,()=>console.log('Quran Video Studio API listening on '+PORT));
