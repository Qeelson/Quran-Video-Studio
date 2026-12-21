/* On-device renderer: records a canvas composition and recitation audio locally. */
window.QuranLocalRenderer = {
 async render({videoFile,audioTracks,verses,options,onProgress}){
  if(!videoFile)throw new Error('Choose a saved background video first.');
  if(!audioTracks?.length)throw new Error('No recitation audio is available for this selection.');
  if(!('MediaRecorder'in window)||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support on-device video recording. Try the latest Chrome on Android.');
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.loop=true;video.src=URL.createObjectURL(videoFile);
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error('Could not open the background video.'));video.load()});
  const canvas=document.createElement('canvas');const portrait=options.aspectRatio==='portrait';canvas.width=portrait?720:1280;canvas.height=portrait?1280:720;
  const ctx=canvas.getContext('2d');const stream=canvas.captureStream(30);
  const audioContext=new AudioContext();const destination=audioContext.createMediaStreamDestination();
  destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  if(!mime)throw new Error('This browser cannot record WebM video. Please update Chrome.');
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000,audioBitsPerSecond:160000});
  const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  let current=0,elapsed=0,total=0,raf=0,failed=null;
  const audios=audioTracks.map(track=>{const el=new Audio();el.crossOrigin='anonymous';el.preload='auto';el.src=track.audioUrl;const source=audioContext.createMediaElementSource(el);source.connect(destination);return {el,track,source}});
  const durationOf=async item=>new Promise(resolve=>{if(Number.isFinite(item.el.duration)){resolve(item.el.duration);return}const done=()=>resolve(Number.isFinite(item.el.duration)?item.el.duration:5);item.el.addEventListener('loadedmetadata',done,{once:true});item.el.addEventListener('error',()=>resolve(5),{once:true});item.el.load()});
  const durations=await Promise.all(audios.map(durationOf));if(durations.some((d,i)=>!Number.isFinite(d)||d<=0||!audioTracks[i].audioUrl))throw new Error('One or more recitation audio files could not be loaded. Try another reciter or check your internet connection.');total=durations.reduce((a,b)=>a+b,0);
  const draw=()=>{
   if(video.readyState>=2){const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);const w=video.videoWidth*scale,h=video.videoHeight*scale;ctx.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h)}else{ctx.fillStyle='#101713';ctx.fillRect(0,0,canvas.width,canvas.height)}
   const index=Math.min(current,verses.length-1);const verse=verses[index];if(verse){
    const style=options.subtitleStyle||'classic';const y=options.subtitlePosition==='Upper centre'?canvas.height*.2:options.subtitlePosition==='Centre'?canvas.height*.55:canvas.height*.78;
    const maxWidth=canvas.width*.86;ctx.textAlign='center';ctx.textBaseline='middle';
    const arabic=options.showArabic?verse.arabic:'';const english=options.showEnglish?verse.english:'';
    if(style==='cinematic'){ctx.fillStyle='rgba(0,0,0,.56)';ctx.fillRect(canvas.width*.04,y-(english?100:65),canvas.width*.92,english?210:130)}
    ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.fillStyle=options.textColor||'#FFFFFF';
    if(arabic){ctx.direction='rtl';ctx.font='bold '+Math.round(options.arabicFontSize*(canvas.width/1280)*1.8)+'px serif';ctx.fillText(arabic,canvas.width/2,y- (english?36:0),maxWidth)}
    if(english){ctx.direction='ltr';ctx.font=Math.round(options.englishFontSize*(canvas.width/1280)*2)+'px sans-serif';ctx.fillText(english,canvas.width/2,y+48,maxWidth)}
    ctx.shadowBlur=0;
   }
   raf=requestAnimationFrame(draw);
  };
  const stop=()=>new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});
  try{
   try{await video.play()}catch(error){throw new Error('Your background footage cannot be played by this browser. Please convert it to MP4 (H.264) and select it again.')}await audioContext.resume();draw();recorder.start(1000);
   for(current=0;current<audios.length;current++){
    const item=audios[current];item.el.currentTime=0;try{await item.el.play()}catch(error){throw new Error('Recitation audio for verse '+item.track.numberInSurah+' could not be played. Try another reciter or check your internet connection.');}
    await new Promise((resolve,reject)=>{item.el.onended=resolve;item.el.onerror=()=>reject(new Error('A recitation track could not be played.'));});
    elapsed+=durations[current];onProgress?.(Math.min(99,Math.round(elapsed/total*100)));
   }
   cancelAnimationFrame(raf);await stop();
   const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error('The browser produced an empty video.');
   const result={blob,filename:'quran-video.webm',mimeType:mime,duration:total};
   return result;
  }catch(error){failed=error;cancelAnimationFrame(raf);if(recorder.state!=='inactive')await stop();throw failed}
  finally{cancelAnimationFrame(raf);video.pause();URL.revokeObjectURL(video.src);audios.forEach(x=>{x.el.pause();x.el.removeAttribute('src');x.el.load()});stream.getTracks().forEach(t=>t.stop());destination.stream.getTracks().forEach(t=>t.stop());await audioContext.close()}
 }
};