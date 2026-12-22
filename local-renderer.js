/* On-device renderer: records a canvas composition and recitation audio locally. */
window.QuranLocalRenderer = {
 async render({videoFile,videoFiles=[],backgroundImages=[],audioTracks,verses,options,onProgress}){
  const footageFiles=videoFiles.length?videoFiles:(videoFile?[videoFile]:[]);
  if(!footageFiles.length&&!backgroundImages.length)throw new Error('Choose one or more background videos or at least one image.');
  if(backgroundImages.length>20)throw new Error('Select no more than 20 background images.');
  if(!audioTracks?.length)throw new Error('No recitation audio is available for this selection.');
  if(!('MediaRecorder'in window)||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support on-device video recording. Try the latest Chrome on Android.');
  const videos=footageFiles.map(()=>{const element=document.createElement('video');element.muted=true;element.playsInline=true;element.loop=true;return element});
  const videoUrls=footageFiles.map(file=>URL.createObjectURL(file));
  await Promise.all(videos.map((video,index)=>new Promise((resolve,reject)=>{
   let settled=false;const timer=setTimeout(()=>finish(new Error('Background video '+(index+1)+' took too long to load. Try MP4 encoded with H.264.')),25000);
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);video.removeEventListener('loadedmetadata',ready);video.removeEventListener('error',failed);error?reject(error):resolve()};
   const ready=()=>{if(!video.videoWidth||!video.videoHeight)return finish(new Error('Video '+(index+1)+' has no readable frames. Convert it to MP4 (H.264).'));finish()};
   const failed=()=>finish(new Error('Browser cannot decode video '+(index+1)+' ('+(footageFiles[index].type||'unknown format')+'). Convert it to MP4 (H.264).'));
   video.addEventListener('loadedmetadata',ready,{once:true});video.addEventListener('error',failed,{once:true});video.src=videoUrls[index];video.load();
  })));
  const imageUrls=backgroundImages.map(file=>URL.createObjectURL(file));
  const images=await Promise.all(imageUrls.map((url,index)=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Could not load background image '+(index+1)+'. Use JPG, PNG or WebP.'));img.src=url})));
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
  await document.fonts?.ready;
  const wrapText=(text,font,maxWidth)=>{
   ctx.font=font;const words=String(text||'').split(/\\s+/);const lines=[];let line='';
   for(const word of words){const test=line?line+' '+word:word;if(line&&ctx.measureText(test).width>maxWidth){lines.push(line);line=word}else line=test}
   if(line)lines.push(line);return lines;
  };
  const draw=()=>{
   const elapsed=Math.max(0,audioContext.currentTime-audioStart);let offset=0;current=0;while(current<durations.length-1&&elapsed>=offset+durations[current]){offset+=durations[current];current++}
   const sequence=[...videos.map((element)=>({kind:'video',element})),...images.map((element)=>({kind:'image',element}))];const sequenceIndex=current%sequence.length;const selected=sequence[sequenceIndex];const background=selected?.element;const ready=selected?.kind==='image'?!!background?.naturalWidth:!!background&&background.readyState>=2;if(ready){const bw=selected.kind==='image'?background.naturalWidth:background.videoWidth,bh=selected.kind==='image'?background.naturalHeight:background.videoHeight;const scale=Math.max(canvas.width/bw,canvas.height/bh);const w=bw*scale,h=bh*scale;ctx.drawImage(background,(canvas.width-w)/2,(canvas.height-h)/2,w,h)}else{ctx.fillStyle='#101713';ctx.fillRect(0,0,canvas.width,canvas.height)}
   const bannerHeight=Math.max(48,Math.round(canvas.height*.105));const bannerY=options.surahBannerPosition==='bottom'?canvas.height-bannerHeight:0;const banner=ctx.createLinearGradient(0,bannerY,canvas.width,bannerY+bannerHeight);banner.addColorStop(0,'rgba(7,10,8,.84)');banner.addColorStop(.52,'rgba(15,17,14,.54)');banner.addColorStop(1,'rgba(7,10,8,.84)');ctx.fillStyle=banner;ctx.fillRect(0,bannerY,canvas.width,bannerHeight);ctx.strokeStyle='rgba(218,198,151,.28)';ctx.lineWidth=1.5;ctx.strokeRect(0,bannerY+1,canvas.width,bannerHeight-2);ctx.save();ctx.shadowColor='#000';ctx.shadowBlur=8*canvas.width/720;ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.direction='rtl';ctx.textAlign='left';ctx.font='700 '+Math.round(canvas.width*.034)+'px Amiri, serif';ctx.fillText('سورة '+(options.surahArabicName||''),canvas.width*.045,bannerY+bannerHeight/2,canvas.width*.43);ctx.textAlign='right';ctx.font='700 '+Math.round(canvas.width*.026)+'px Amiri, serif';ctx.fillText('الْقُرْآنُ الْكَرِيمُ',canvas.width*.955,bannerY+bannerHeight/2,canvas.width*.38);ctx.restore();\n   const shade=ctx.createLinearGradient(0,canvas.height*.35,0,canvas.height);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,0,0,.55)');ctx.fillStyle=shade;ctx.fillRect(0,0,canvas.width,canvas.height);
   const index=Math.min(current,verses.length-1),verse=verses[index];
   if(verse){
    const style=options.subtitleStyle||'classic',scale=canvas.width/720;
    const arabic=options.showArabic?verse.arabic:'',english=options.showEnglish?verse.english:'';
    const arabicSize=Math.max(18,Math.round((options.arabicFontSize||36)*scale));
    const englishSize=Math.max(10,Math.round((options.englishFontSize||12)*scale));
    const maxWidth=canvas.width*.86,gap=14*scale;
    const arabicFont=String(options.arabicFontWeight||400)+' '+arabicSize+'px Amiri, serif',englishFont='500 '+englishSize+'px "DM Sans", sans-serif';
    const arabicLines=arabic?wrapText(arabic,arabicFont,maxWidth):[];
    const englishLines=english?wrapText(english,englishFont,maxWidth):[];
    const arabicLineHeight=arabicSize*1.55,englishLineHeight=englishSize*1.45;
    const ornament=false,label=false;
    const ornamentHeight=0,labelHeight=0;
    const contentHeight=ornamentHeight+(arabicLines.length?arabicLines.length*arabicLineHeight+gap:0)+(englishLines.length?englishLines.length*englishLineHeight+gap:0)+labelHeight;
    const centerY=canvas.height*(Math.max(8,Math.min(92,Number(options.textPosition??72)))/100);
    let top=centerY-contentHeight/2;
    if(style==='minimal'){ctx.fillStyle='rgba(0,0,0,.24)';ctx.fillRect(canvas.width*.04,top-14*scale,canvas.width*.92,contentHeight+28*scale)}
    if(style==='cinematic'){const panel=ctx.createLinearGradient(0,top-22*scale,0,top+contentHeight+22*scale);panel.addColorStop(0,'rgba(0,0,0,.08)');panel.addColorStop(1,'rgba(0,0,0,.72)');ctx.fillStyle=panel;ctx.fillRect(canvas.width*.04,top-22*scale,canvas.width*.92,contentHeight+44*scale)}
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='#000';ctx.shadowBlur=style==='cinematic'?18*scale:8*scale;
    
    if(arabicLines.length){ctx.direction='rtl';ctx.font=arabicFont;ctx.fillStyle=options.textColor||'#FFFFFF';arabicLines.forEach((line,i)=>ctx.fillText(line,canvas.width/2,top+arabicLineHeight*(i+.5),maxWidth));top+=arabicLines.length*arabicLineHeight+gap}
    if(englishLines.length){ctx.direction='ltr';ctx.font=englishFont;ctx.fillStyle=options.textColor||'#F1F0E8';englishLines.forEach((line,i)=>ctx.fillText(line,canvas.width/2,top+englishLineHeight*(i+.5),maxWidth));top+=englishLines.length*englishLineHeight+gap}
    
    ctx.shadowBlur=0;
   }
   if(total>0)onProgress?.(Math.min(99,Math.max(0,Math.round(Math.max(0,elapsed)/total*100))));raf=requestAnimationFrame(draw);
  };
  const stop=()=>new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});
  let wakeLock=null;
  try{
   try{await Promise.all(videos.map(video=>video.play()))}catch(error){throw new Error('One of your background videos cannot be played by this browser. Convert it to MP4 (H.264) and select it again.')}
   await audioContext.resume();
   if(navigator.wakeLock?.request){try{wakeLock=await navigator.wakeLock.request('screen')}catch(error){console.warn('Screen wake lock unavailable',error)}}
   audioStart=audioContext.currentTime+0.15;
   draw();recorder.start(1000);
   await new Promise((resolve,reject)=>{
    let cursor=audioStart;
    decodedTracks.forEach((item,index)=>{const source=audioContext.createBufferSource();source.buffer=item.buffer;source.connect(destination);scheduledSources.push(source);if(index===decodedTracks.length-1)source.onended=resolve;source.start(cursor);cursor+=item.buffer.duration});
    if(!scheduledSources.length)reject(new Error('No audio tracks were prepared.'));
   });
   await new Promise(resolve=>setTimeout(resolve,300));
   cancelAnimationFrame(raf);await stop();
   if(failed)throw failed;const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error('The browser produced an empty video. Try a shorter verse range or use Chrome.');
   const result={blob,filename:'quran-video.webm',mimeType:mime,duration:total};
   return result;
  }catch(error){failed=error;cancelAnimationFrame(raf);if(recorder.state!=='inactive')await stop();throw failed}
  finally{cancelAnimationFrame(raf);if(wakeLock){try{await wakeLock.release()}catch(error){}}videos.forEach(video=>video.pause());videoUrls.forEach(URL.revokeObjectURL);imageUrls.forEach(URL.revokeObjectURL);scheduledSources.forEach(source=>{try{source.stop()}catch(error){}});stream.getTracks().forEach(t=>t.stop());destination.stream.getTracks().forEach(t=>t.stop());await audioContext.close()}
 }
};