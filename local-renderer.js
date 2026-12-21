/* On-device renderer: records a canvas composition and recitation audio locally. */
window.QuranLocalRenderer = {
 async render({videoFile,audioTracks,verses,options,onProgress}){
  if(!videoFile)throw new Error('Choose a saved background video first.');
  if(!audioTracks?.length)throw new Error('No recitation audio is available for this selection.');
  if(!('MediaRecorder'in window)||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support on-device video recording. Try the latest Chrome on Android.');
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.loop=true;video.src=URL.createObjectURL(videoFile);
  await new Promise((resolve,reject)=>{let settled=false;const timer=setTimeout(()=>finish(new Error('Background video took too long to load. Try an MP4 encoded with H.264.')),20000);const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);video.removeEventListener('loadedmetadata',ready);video.removeEventListener('error',failed);error?reject(error):resolve()};const ready=()=>{if(!video.videoWidth||!video.videoHeight)return finish(new Error('The selected video has no readable video frames. Convert it to MP4 (H.264).'));finish()};const failed=()=>finish(new Error('Browser cannot decode this footage ('+(videoFile.type||'unknown format')+'). Convert it to MP4 (H.264) and try again.'));video.addEventListener('loadedmetadata',ready,{once:true});video.addEventListener('error',failed,{once:true});video.load()});
  const canvas=document.createElement('canvas');const portrait=options.aspectRatio==='portrait';canvas.width=portrait?720:1280;canvas.height=portrait?1280:720;
  const ctx=canvas.getContext('2d');const stream=canvas.captureStream(30);
  const audioContext=new AudioContext();const destination=audioContext.createMediaStreamDestination();
  destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  if(!mime)throw new Error('This browser cannot record WebM video. Please update Chrome.');
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000,audioBitsPerSecond:160000});
  const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=e=>{failed=e.error||new Error('Browser video recorder failed.')};
  let current=0,elapsed=0,total=0,raf=0,failed=null;
  const decodedTracks=[];for(const track of audioTracks){const urls=[track.audioUrl,...(track.audioSecondary||[])].filter((url,index,all)=>url&&all.indexOf(url)===index);let lastError;let decoded=null;for(const url of urls){try{const response=await fetch(url,{mode:'cors',cache:'force-cache'});if(!response.ok)throw new Error('Audio server returned HTTP '+response.status);const bytes=await response.arrayBuffer();const buffer=await audioContext.decodeAudioData(bytes);decoded={track,buffer};break}catch(error){lastError=error}}if(!decoded)throw new Error('Could not load recitation audio for verse '+track.numberInSurah+'. '+(lastError?.message||'The audio server may be blocking browser access.'));decodedTracks.push(decoded);onProgress?.(Math.round(decodedTracks.length/audioTracks.length*10))}
  const durations=decodedTracks.map(item=>item.buffer.duration);if(durations.some(d=>!Number.isFinite(d)||d<=0))throw new Error('One or more recitation files have invalid durations.');total=durations.reduce((a,b)=>a+b,0);
  const scheduledSources=[];let audioStart=0;
  const draw=()=>{
   if(video.readyState>=2){const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);const w=video.videoWidth*scale,h=video.videoHeight*scale;ctx.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h)}else{ctx.fillStyle='#101713';ctx.fillRect(0,0,canvas.width,canvas.height)}
   const elapsed=audioContext.currentTime-audioStart;let offset=0;current=0;while(current<durations.length-1&&elapsed>=offset+durations[current]){offset+=durations[current];current++}const index=Math.min(current,verses.length-1);const verse=verses[index];if(verse){
    const style=options.subtitleStyle||'classic';const y=options.subtitlePosition==='Upper centre'?canvas.height*.2:options.subtitlePosition==='Centre'?canvas.height*.55:canvas.height*.78;
    const maxWidth=canvas.width*.86;ctx.textAlign='center';ctx.textBaseline='middle';
    const arabic=options.showArabic?verse.arabic:'';const english=options.showEnglish?verse.english:'';
    if(style==='cinematic'){ctx.fillStyle='rgba(0,0,0,.56)';ctx.fillRect(canvas.width*.04,y-(english?100:65),canvas.width*.92,english?210:130)}
    ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.fillStyle=options.textColor||'#FFFFFF';
    if(arabic){ctx.direction='rtl';ctx.font='bold '+Math.round(options.arabicFontSize*(canvas.width/1280)*1.8)+'px serif';ctx.fillText(arabic,canvas.width/2,y- (english?36:0),maxWidth)}
    if(english){ctx.direction='ltr';ctx.font=Math.round(options.englishFontSize*(canvas.width/1280)*2)+'px sans-serif';ctx.fillText(english,canvas.width/2,y+48,maxWidth)}
    ctx.shadowBlur=0;
   }
   if(total>0)onProgress?.(Math.min(99,Math.max(0,Math.round(Math.max(0,elapsed)/total*100))));raf=requestAnimationFrame(draw);
  };
  const stop=()=>new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});
  try{
   try{await video.play()}catch(error){throw new Error('Your background footage cannot be played by this browser. Please convert it to MP4 (H.264) and select it again.')}await audioContext.resume();draw();recorder.start(1000);
   await new Promise((resolve,reject)=>{
    audioStart=audioContext.currentTime+0.12;let cursor=audioStart;
    decodedTracks.forEach((item,index)=>{const source=audioContext.createBufferSource();source.buffer=item.buffer;source.connect(destination);scheduledSources.push(source);if(index===decodedTracks.length-1)source.onended=resolve;source.start(cursor);cursor+=item.buffer.duration});
    if(!scheduledSources.length)reject(new Error('No audio tracks were prepared.'));
   });
   cancelAnimationFrame(raf);await stop();
   if(failed)throw failed;const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error('The browser produced an empty video. Try a shorter verse range or use Chrome.');
   const result={blob,filename:'quran-video.webm',mimeType:mime,duration:total};
   return result;
  }catch(error){failed=error;cancelAnimationFrame(raf);if(recorder.state!=='inactive')await stop();throw failed}
  finally{cancelAnimationFrame(raf);video.pause();URL.revokeObjectURL(video.src);scheduledSources.forEach(source=>{try{source.stop()}catch(error){}});stream.getTracks().forEach(t=>t.stop());destination.stream.getTracks().forEach(t=>t.stop());await audioContext.close()}
 }
};