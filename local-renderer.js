// Recitation files for preview and video. A weak connection often drops one verse,
// so every address is tried several times before giving up.
window.QuranAudio={
  async load(track,context){
    const urls=[track.audioUrl,...(track.audioSecondary||[])].filter((url,index,all)=>url&&all.indexOf(url)===index);
    let lastError=null;
    for(let attempt=0;attempt<4;attempt++){
      if(attempt)await new Promise(resolve=>setTimeout(resolve,attempt*1500));
      for(const url of urls){
        const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),45000);
        try{
          const response=url.startsWith('offline:')?await window.QuranOffline.response(url):await fetch(url,{mode:'cors',cache:attempt?'reload':'force-cache',signal:abort.signal});
          if(!response.ok)throw new Error('Audio server returned HTTP '+response.status);
          return {url,buffer:await context.decodeAudioData(await response.arrayBuffer())};
        }catch(error){lastError=error}
        finally{clearTimeout(timer)}
      }
    }
    throw new Error('Could not load recitation audio for verse '+track.numberInSurah+'. Check your internet connection and try again. ('+(lastError?.message||'audio unavailable')+')');
  }
};
/* Transitions, shared by the previews and the finished videos.
   Pictures change when the words change. A video keeps playing and only gives way
   when it ends, or at the end of an ayah once it has had a fair turn. */
window.QuranTransitions=(()=>{
  const TYPES=['fade','zoom','wipe','dip'],SECONDS=.7,WORDS=.45,CLIP=10,HOLD=2;
  const on=()=>{try{return localStorage.getItem('qsTransitions')!=='off'}catch(e){return true}};
  // Random, never the same one twice in a row.
  const picker=list=>{let last='';return()=>{const choices=list.filter(x=>x!==last);return last=choices[Math.floor(Math.random()*choices.length)]}};
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  // Decides which background is on screen. "kinds" lists 'image' or 'video' in order.
  function director(kinds){
    let index=0,words=null,part=null,since=0;
    return(wordsKey,partKey,now,ended=false)=>{
      let move=false;
      if(words===null)since=now;
      else if(wordsKey!==words)move=partKey!==part?kinds[index]==='image'||now-since>=CLIP:kinds[index]==='image'&&now-since>=HOLD;
      if(ended)move=true;
      words=wordsKey;part=partKey;
      if(move&&kinds.length>1){index=(index+1)%kinds.length;since=now}
      return index;
    };
  }
  // How newly shown words arrive.
  function words(){
    const pick=picker(['fade','rise']);let key=null,started=0,type='fade';
    const state={busy:false};
    state.at=(next,now,height)=>{
      if(next!==key){key=next;started=now;type=pick()}
      const t=on()?Math.min(1,Math.max(0,(now-started)/WORDS)):1;state.busy=t<1;
      return{alpha:t,rise:type==='rise'?(1-ease(t))*height*.025:0};
    };
    return state;
  }
  // Paints the background of an export, blending from the last frame of the previous one.
  function painter(width,height){
    const make=()=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c};
    const live=make(),before=make(),mask=make(),liveCtx=live.getContext('2d'),beforeCtx=before.getContext('2d'),maskCtx=mask.getContext('2d'),pick=picker(TYPES);
    let key=null,type=null,started=0;
    return(ctx,nextKey,now,paint)=>{
      if(key!==null&&nextKey!==key&&on()){beforeCtx.drawImage(live,0,0);type=pick();started=now}
      key=nextKey;paint(liveCtx);
      const t=type?(now-started)/SECONDS:1;
      if(t>=1){type=null;ctx.drawImage(live,0,0);return}
      const p=ease(Math.max(0,t));ctx.save();
      if(type==='wipe'){
        // The new picture shows from the left behind a soft edge.
        const soft=width*.2,edge=p*(width+soft),fade=maskCtx.createLinearGradient(edge-soft,0,edge,0);
        fade.addColorStop(0,'#000');fade.addColorStop(1,'rgba(0,0,0,0)');
        maskCtx.globalCompositeOperation='copy';maskCtx.drawImage(live,0,0);
        maskCtx.globalCompositeOperation='destination-in';maskCtx.fillStyle=fade;maskCtx.fillRect(0,0,width,height);
        ctx.drawImage(before,0,0);ctx.drawImage(mask,0,0);
      }
      else if(type==='dip'){ctx.drawImage(p<.5?before:live,0,0);ctx.fillStyle='rgba(0,0,0,'+(1-Math.abs(p-.5)*2)+')';ctx.fillRect(0,0,width,height)}
      // Zoom settles from slightly larger, so no edges ever show.
      else{ctx.drawImage(before,0,0);ctx.globalAlpha=p;const grow=type==='zoom'?1.12-.12*p:1;ctx.drawImage(live,width*(1-grow)/2,height*(1-grow)/2,width*grow,height*grow)}
      ctx.restore();
    };
  }
  // Cover-fits a picture or video frame; "grow" gives a lone picture its slow zoom.
  function cover(ctx,media,width,height,grow=1){
    const mw=media.naturalWidth||media.videoWidth,mh=media.naturalHeight||media.videoHeight;
    if(!mw||!mh||(media.readyState!==undefined&&media.readyState<2)){ctx.fillStyle='#101713';ctx.fillRect(0,0,width,height);return}
    const scale=Math.max(width/mw,height/mh)*grow;ctx.drawImage(media,(width-mw*scale)/2,(height-mh*scale)/2,mw*scale,mh*scale);
  }
  const zoomAt=seconds=>on()?1.08-.08*Math.cos(seconds*Math.PI/20):1;
  // The Quran preview shows real elements: freeze the old view and move it off the new one.
  const pickView=picker(TYPES);
  function freeze(host,media){
    if(!on()||!media||!host.clientWidth)return null;
    const copy=document.createElement('canvas');copy.width=host.clientWidth;copy.height=host.clientHeight;copy.className='transition-frame';
    cover(copy.getContext('2d'),media,copy.width,copy.height);return copy;
  }
  function reveal(copy,node){
    if(!copy||!node?.animate)return;
    node.parentNode.querySelectorAll('.transition-frame').forEach(old=>old.remove());
    copy.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
    node.after(copy);
    const type=pickView(),timing={duration:SECONDS*1000,easing:'ease-in-out',fill:'forwards'},incoming={duration:SECONDS*1000,easing:'ease-in-out'};
    const run=()=>{
      let done;
      if(type==='wipe'){
        const edge='linear-gradient(90deg,transparent 40%,#000 60%)';
        Object.assign(copy.style,{maskImage:edge,webkitMaskImage:edge,maskSize:'250% 100%',webkitMaskSize:'250% 100%'});
        done=copy.animate([{maskPosition:'100% 0',webkitMaskPosition:'100% 0'},{maskPosition:'0% 0',webkitMaskPosition:'0% 0'}],timing);
      }else if(type==='dip'){
        done=copy.animate([{opacity:1,filter:'brightness(1)'},{opacity:1,filter:'brightness(0)',offset:.5},{opacity:0,filter:'brightness(0)',offset:.51},{opacity:0,filter:'brightness(0)'}],timing);
        node.animate([{filter:'brightness(0)'},{filter:'brightness(0)',offset:.5},{filter:'brightness(1)'}],incoming);
      }else{
        done=copy.animate([{opacity:1},{opacity:0}],timing);
        if(type==='zoom')node.animate([{transform:'scale(1.12)'},{transform:'scale(1)'}],incoming);
      }
      done.onfinish=()=>copy.remove();
    };
    // A new video keeps the old view up until it has a frame to show.
    if(node.tagName==='VIDEO'&&node.readyState<2)node.addEventListener('loadeddata',run,{once:true});else run();
  }
  return{on,director,words,painter,cover,zoomAt,freeze,reveal};
})();
/* On-device renderer: records a canvas composition and recitation audio locally. */
window.QuranLocalRenderer = {
 async render({videoFile,videoFiles=[],backgroundImages=[],audioTracks,verses,options,onProgress,onLoad}){
  const footageFiles=videoFiles.length?videoFiles:(videoFile?[videoFile]:[]);
  if(!footageFiles.length&&!backgroundImages.length)throw new Error('Choose one or more background videos or at least one image.');
  if(backgroundImages.length>20)throw new Error('Select no more than 20 background images.');
  if(!audioTracks?.length)throw new Error('No recitation audio is available for this selection.');
  if(!('MediaRecorder'in window)||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support on-device video recording. Try the latest Chrome on Android.');
  if(document.fonts?.load)await Promise.all(['400 40px '+(options.arabicFontFamily||'"Amiri", serif'),'500 24px "DM Sans"'].map(font=>document.fonts.load(font,'سورة A').catch(()=>{})));
  if(document.fonts?.load)await Promise.race([document.fonts.load('400 42px "Amoshref Thulth"','سورة'),new Promise(done=>setTimeout(done,5000))]).catch(error=>console.warn('Surah name font unavailable; using a fallback font.',error));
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
  // Optional original sound of the background videos, only for the one on screen.
  const videoGains=options.sourceVolume>0?videos.map(video=>{video.muted=false;const gain=audioContext.createGain();gain.gain.value=0;audioContext.createMediaElementSource(video).connect(gain).connect(destination);return gain}):[];
  const mime=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  if(!mime)throw new Error('This browser cannot record MP4 or WebM video. Please update Chrome.');
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000,audioBitsPerSecond:160000});
  const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=e=>{failed=e.error||new Error('Browser video recorder failed.')};
  let current=0,elapsed=0,total=0,raf=0,failed=null;
  const decodedTracks=[],decodedByUrl=new Map();for(const [position,track] of audioTracks.entries()){onLoad?.(position,audioTracks.length);let buffer=decodedByUrl.get(track.audioUrl);if(!buffer){buffer=(await window.QuranAudio.load(track,audioContext)).buffer;decodedByUrl.set(track.audioUrl,buffer)}const start=Number.isFinite(track.segmentStartMs)?track.segmentStartMs/1000:0;const end=Number.isFinite(track.segmentEndMs)?track.segmentEndMs/1000:buffer.duration;if(start<0||end<=start||end>buffer.duration+.25)throw new Error('Invalid verse timing data for verse '+track.numberInSurah+'.');decodedTracks.push({track,buffer,start,end,duration:end-start});if(decodedTracks.reduce((a,b)=>a+b.duration,0)>900)throw new Error('Choose a shorter verse range: one export is limited to 15 minutes.');onProgress?.(Math.round(decodedTracks.length/audioTracks.length*10))}
  const durations=decodedTracks.map(item=>item.duration+this.versePause(item.track));if(durations.some(d=>!Number.isFinite(d)||d<=0))throw new Error('One or more recitation files have invalid durations.');total=durations.reduce((a,b)=>a+b,0);
  const scheduledSources=[];let audioStart=0;
  await document.fonts?.ready;
  if(options.oneLine)await window.QuranSplit?.load(options.reciterId,options.surahNumber);
  const sequence=[...videos.map(element=>({kind:'video',element})),...images.map(element=>({kind:'image',element}))];
  const FX=window.QuranTransitions,choose=FX.director(sequence.map(item=>item.kind)),paint=FX.painter(canvas.width,canvas.height),entrance=FX.words();
  let part={ayah:-1,piece:0},passes=0,lastTime=0,lastIndex=0;
  const draw=()=>{
   const elapsed=Math.max(0,audioContext.currentTime-audioStart);let offset=0;current=0;while(current<durations.length-1&&elapsed>=offset+durations[current]){offset+=durations[current];current++}
   const last=sequence[lastIndex];let ended=false;
   if(last.kind==='video'){ended=last.element.currentTime<lastTime-.5;}
   const sequenceIndex=choose(current+':'+(part.ayah===current?part.piece:0),current,elapsed,ended),{kind,element}=sequence[sequenceIndex];
   if(ended)passes++;
   lastIndex=sequenceIndex;lastTime=kind==='video'?element.currentTime:0;
   videoGains.forEach((gain,i)=>{gain.gain.value=i===sequenceIndex?options.sourceVolume:0});
   paint(ctx,sequenceIndex+':'+passes,elapsed,layer=>FX.cover(layer,element,canvas.width,canvas.height,sequence.length===1&&kind==='image'?FX.zoomAt(elapsed):1));
const activeTrack=decodedTracks[current],override=options.timings?.find(item=>Number(item.number)===Number(activeTrack.track.numberInSurah)),localElapsed=elapsed-offset,visibleStart=Number.isFinite(override?.start)?override.start:0,visibleEnd=Number.isFinite(override?.end)?override.end:durations[current];let shown=localElapsed>=visibleStart&&localElapsed<visibleEnd?verses[current]||null:null;
   if(shown&&options.oneLine&&window.QuranSplit){
    if(!activeTrack.timing)activeTrack.timing=window.QuranSplit.timing({reciter:options.reciterId,surah:options.surahNumber,ayah:Number(activeTrack.track.numberInSurah),arabic:shown.arabic,buffer:activeTrack.buffer,start:activeTrack.start,duration:activeTrack.duration});
    shown={...shown,time:localElapsed,timing:activeTrack.timing};
   }
   window.QuranLocalRenderer.drawText(ctx,canvas,shown,{...options,appear:piece=>{part={ayah:current,piece};return entrance.at(current+':'+piece,elapsed,canvas.height)}});
   if(total>0)onProgress?.(Math.min(99,Math.max(0,Math.round(Math.max(0,elapsed)/total*100))));raf=requestAnimationFrame(draw);
  };
  const stop=()=>new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});
  let wakeLock=null,onHidden=null;
  try{
   try{await Promise.all(videos.map(video=>video.play()))}catch(error){throw new Error('One of your background videos cannot be played by this browser. Convert it to MP4 (H.264) and select it again.')}
   await audioContext.resume();
   if(navigator.wakeLock?.request){try{wakeLock=await navigator.wakeLock.request('screen')}catch(error){console.warn('Screen wake lock unavailable',error)}}
   audioStart=audioContext.currentTime+0.15;
   draw();recorder.start(1000);
   await new Promise((resolve,reject)=>{
    let cursor=audioStart;
    onHidden=()=>{if(document.hidden)reject(new Error('Export stopped because the app left the screen. Keep it open and try again.'))};document.addEventListener('visibilitychange',onHidden);onHidden();
    decodedTracks.forEach((item,index)=>{const source=this.playVerse(audioContext,item,destination,cursor);scheduledSources.push(source);if(index===decodedTracks.length-1)source.onended=resolve;cursor+=durations[index]});
    if(!scheduledSources.length)reject(new Error('No audio tracks were prepared.'));
   });
   await new Promise(resolve=>setTimeout(resolve,300));
   cancelAnimationFrame(raf);await stop();
   if(failed)throw failed;const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error('The browser produced an empty video. Try a shorter verse range or use Chrome.');
   const result={blob,filename:'quran-video.'+(mime.startsWith('video/mp4')?'mp4':'webm'),mimeType:mime,duration:total};
   return result;
  }catch(error){failed=error;cancelAnimationFrame(raf);if(recorder.state!=='inactive')await stop();throw failed}
  finally{cancelAnimationFrame(raf);if(onHidden)document.removeEventListener('visibilitychange',onHidden);if(wakeLock){try{await wakeLock.release()}catch(error){}}videos.forEach(video=>video.pause());videoUrls.forEach(URL.revokeObjectURL);imageUrls.forEach(URL.revokeObjectURL);scheduledSources.forEach(source=>{try{source.stop()}catch(error){}});stream.getTracks().forEach(t=>t.stop());destination.stream.getTracks().forEach(t=>t.stop());await audioContext.close()}
 }
 ,
 // Verses are joined as in Listen: the end of each fades away, then a short breath. Parts of one
 // continuous recording run straight on.
 versePause(track){return Number.isFinite(track?.segmentStartMs)?0:.25},
 playVerse(context,item,destination,when){
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=item.buffer;source.connect(gain);gain.connect(destination);
  const fade=Math.min(this.versePause(item.track)?.12:.015,item.duration/3);
  gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(1,when+.015);
  gain.gain.setValueAtTime(1,when+item.duration-fade);gain.gain.linearRampToValueAtTime(0,when+item.duration);
  source.start(when,item.start,item.duration);return source;
 },
 async renderSlides({slides,mediaFiles,mediaType,audioFile=null,options={},onProgress=()=>{}}){
  if(!Array.isArray(slides)||!slides.length)throw new Error('Choose at least one item to include in the video.');
  if(!Array.isArray(mediaFiles)||!mediaFiles.length)throw new Error('Choose at least one background file.');
  if(slides.some(item=>!Number.isFinite(item.duration)||item.duration<=0))throw new Error('Every item needs a valid display duration.');
  const total=slides.reduce((sum,item)=>sum+item.duration,0);
  if(total>900)throw new Error('One export is limited to 15 minutes. Shorten the video or export fewer items.');
  if(!('MediaRecorder'in window)||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support on-device video recording. Update Chrome and try again.');
  const urls=mediaFiles.map(file=>URL.createObjectURL(file)),videos=[],images=[];
  let canvasStream=null,audioContext=null,audioDestination=null,recorder=null,raf=0,wakeLock=null,visibilityHandler=null;const audioSources=[];
  try{
   if(mediaType==='video'){
    for(let i=0;i<mediaFiles.length;i++){
     const video=document.createElement('video');video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';video.src=urls[i];
     await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error('Could not load background video '+(i+1)+'. Use MP4 (H.264).'));video.load()});
     if(!video.videoWidth||!video.videoHeight)throw new Error('Background video '+(i+1)+' has no readable frames.');
     videos.push(video);
    }
   }else{
    for(let i=0;i<mediaFiles.length;i++){
     const image=new Image();image.src=urls[i];await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Could not load background image '+(i+1)+'.'))});images.push(image);
    }
   }
   const portrait=options.aspectRatio==='portrait',canvas=document.createElement('canvas');canvas.width=portrait?720:1280;canvas.height=portrait?1280:720;
   const ctx=canvas.getContext('2d');canvasStream=canvas.captureStream(30);
   const slideHasAudio=slides.some(slide=>slide.audioFile),hasAudio=!!audioFile||slideHasAudio,audioBuffers=new Map();
   if(hasAudio){
    audioContext=new (window.AudioContext||window.webkitAudioContext)();
    audioDestination=audioContext.createMediaStreamDestination();audioDestination.stream.getAudioTracks().forEach(track=>canvasStream.addTrack(track));
    const files=[...new Set([...(audioFile?[audioFile]:[]),...slides.map(slide=>slide.audioFile).filter(Boolean)])];
    for(const file of files)audioBuffers.set(file,await audioContext.decodeAudioData(await file.arrayBuffer()));
   }
   const mimeCandidates=hasAudio?['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
   const mime=mimeCandidates.find(type=>MediaRecorder.isTypeSupported(type));
   if(!mime)throw new Error('This browser cannot record a supported MP4 or WebM video. Update Chrome and try again.');
   recorder=new MediaRecorder(canvasStream,{mimeType:mime,videoBitsPerSecond:4500000,audioBitsPerSecond:160000});
   const chunks=[];let recorderError=null;recorder.ondataavailable=event=>{if(event.data?.size)chunks.push(event.data)};recorder.onerror=event=>{recorderError=event.error||new Error('Video recording failed.')};
   const stage=this.slideStage({slides,media:mediaType==='video'?videos:images,kind:mediaType==='video'?'video':'image',canvas,options});
   const draw=elapsed=>{stage(elapsed);onProgress(Math.min(99,Math.max(0,Math.round(elapsed/total*100))))};
   if(mediaType==='video')videos.forEach(video=>video.play().catch(()=>{}));
   if(audioContext)await audioContext.resume();
   if(navigator.wakeLock?.request){try{wakeLock=await navigator.wakeLock.request('screen')}catch(error){}}
   const started=performance.now();
   const tick=()=>{const elapsed=(performance.now()-started)/1000;draw(Math.min(total-.001,elapsed));if(elapsed<total)raf=requestAnimationFrame(tick)};
   draw(0);recorder.start(1000);
   const scheduleAudio=(file,startAt)=>{const buffer=audioBuffers.get(file);if(!buffer)return;const source=audioContext.createBufferSource();source.buffer=buffer;source.connect(audioDestination);source.start(audioContext.currentTime+.15+startAt,0,Math.min(buffer.duration,Math.max(.01,total-startAt)));audioSources.push(source)};
   if(audioFile&&!slideHasAudio)scheduleAudio(audioFile,0);else{let slideStart=0;for(const slide of slides){if(slide.audioFile)scheduleAudio(slide.audioFile,slideStart);slideStart+=slide.duration}}
   tick();
   await new Promise((resolve,reject)=>{const timer=setTimeout(resolve,total*1000+300);const stopForBackground=()=>{clearTimeout(timer);reject(new Error('Export stopped because the app left the screen. Keep it open until rendering finishes.'))};visibilityHandler=()=>{if(document.hidden)stopForBackground()};document.addEventListener('visibilitychange',visibilityHandler);if(document.hidden)stopForBackground()});
   cancelAnimationFrame(raf);
   await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});
   if(recorderError)throw recorderError;
   const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error('The browser produced an empty video. Try a shorter export.');
   onProgress(100);
   return {blob,mimeType:mime,filename:'studio-video.'+(mime.startsWith('video/mp4')?'mp4':'webm'),duration:total};
  }finally{
   cancelAnimationFrame(raf);if(visibilityHandler)document.removeEventListener('visibilitychange',visibilityHandler);
   if(recorder&&recorder.state!=='inactive'){try{recorder.stop()}catch(error){}}
   videos.forEach(video=>video.pause());urls.forEach(url=>URL.revokeObjectURL(url));
   audioSources.forEach(source=>{try{source.stop()}catch(error){}});
   if(canvasStream)canvasStream.getTracks().forEach(track=>track.stop());
   if(audioDestination)audioDestination.stream.getTracks().forEach(track=>track.stop());
   if(audioContext)await audioContext.close().catch(()=>{});
   if(wakeLock)await wakeLock.release().catch(()=>{});
  }
 },
 slideStage({slides,media,kind,canvas,options}){
  const FX=window.QuranTransitions,ctx=canvas.getContext('2d'),renderer=this;
  let choose,paint,entrance,passes,lastTime,lastIndex,lastElapsed=-1;
  const reset=()=>{choose=FX.director(media.map(()=>kind));paint=FX.painter(canvas.width,canvas.height);entrance=FX.words();passes=0;lastTime=0;lastIndex=0};
  return elapsed=>{
   // A preview starts again from the beginning when it reaches the end.
   if(elapsed<lastElapsed||lastElapsed<0)reset();lastElapsed=elapsed;
   let index=0,cursor=0;while(index<slides.length-1&&elapsed>=cursor+slides[index].duration){cursor+=slides[index].duration;index++}
   const slide=slides[index],ended=kind==='video'&&media[lastIndex].currentTime<lastTime-.5,at=choose(index,index,elapsed,ended),element=media[at];
   if(ended)passes++;lastIndex=at;lastTime=kind==='video'?element.currentTime:0;
   paint(ctx,at+':'+passes,elapsed,layer=>FX.cover(layer,element,canvas.width,canvas.height,media.length===1&&kind==='image'?FX.zoomAt(elapsed):1));
   renderer.drawText(ctx,canvas,{arabic:slide.arabic||'',english:slide.english||''},{...options,surahTitle:slide.title||options.surahTitle||'',showArabic:options.showArabic!==false,showEnglish:options.showEnglish!==false,appear:()=>entrance.at(index,elapsed,canvas.height)});
   if(slide.reference||slide.repeatCounter){ctx.save();ctx.fillStyle='#f1d99f';ctx.font='500 '+Math.round(canvas.width*(slide.referenceSize||.014))+'px sans-serif';ctx.textAlign='center';if(slide.reference)ctx.fillText(slide.reference,canvas.width/2,canvas.height*.94,canvas.width*.9);if(slide.repeatCounter){ctx.font='600 '+Math.round(canvas.width*.019)+'px sans-serif';ctx.fillText(slide.repeatCounter,canvas.width/2,canvas.height*.88,canvas.width*.9)}ctx.restore()}
  };
 },
 previewSlides({slides,mediaFiles,mediaType,canvas,backdrop,textCanvas=null,textOptions={},audioFile=null,onSlide=()=>{},onStatus=()=>{}}){
  if(!slides?.length)throw new Error('Choose at least one item to preview.');
  if(!mediaFiles?.length)throw new Error('Choose background media before previewing.');
  const isVideo=mediaType==='video',urls=mediaFiles.map(file=>URL.createObjectURL(file)),audioUrls=new Map();
  const media=urls.map(url=>{const element=document.createElement(isVideo?'video':'img');if(isVideo){element.muted=true;element.loop=true;element.playsInline=true;element.preload='auto'}element.src=url;if(isVideo)element.play().catch(()=>{});return element});
  const screen=textCanvas||canvas.appendChild(document.createElement('canvas')),portrait=textOptions.aspectRatio==='portrait';
  screen.width=portrait?720:1280;screen.height=portrait?1280:720;Object.assign(screen.style,{position:'absolute',inset:'0',width:'100%',height:'100%',zIndex:'2',pointerEvents:'none'});
  if(backdrop)backdrop.style.backgroundImage='none';
  const stage=this.slideStage({slides,media,kind:isVideo?'video':'image',canvas:screen,options:textOptions});
  const total=slides.reduce((sum,slide)=>sum+Math.max(.1,slide.duration),0),started=performance.now();
  let raf=0,shown=-1,audio=null,stopped=false;
  const tick=()=>{
   if(stopped)return;const elapsed=((performance.now()-started)/1000)%total;
   let index=0,cursor=0;while(index<slides.length-1&&elapsed>=cursor+slides[index].duration){cursor+=slides[index].duration;index++}
   stage(elapsed);
   if(index!==shown){
    shown=index;const slide=slides[index],slideAudio=slide.audioFile||(index===0?audioFile:null);
    if(slideAudio){if(audio){audio.pause();audio.currentTime=0}let audioUrl=audioUrls.get(slideAudio);if(!audioUrl){audioUrl=URL.createObjectURL(slideAudio);audioUrls.set(slideAudio,audioUrl)}audio=new Audio(audioUrl);audio.play().catch(()=>{})}
    onSlide(slide,index,slides.length);onStatus('Preview playing · '+(index+1)+' / '+slides.length);
   }
   raf=requestAnimationFrame(tick);
  };
  tick();
  return ()=>{stopped=true;cancelAnimationFrame(raf);media.forEach(element=>{if(isVideo)element.pause()});if(audio){audio.pause();audio.currentTime=0}urls.forEach(url=>URL.revokeObjectURL(url));audioUrls.forEach(url=>URL.revokeObjectURL(url));const ctx=screen.getContext('2d');ctx.clearRect(0,0,screen.width,screen.height);if(textCanvas)textCanvas.style.zIndex='0';else screen.remove()};
 }
};
/* Draws the Surah header and subtitles. The live preview and the exported video both use this. */
window.QuranLocalRenderer.drawText=function(ctx,canvas,verse,options){
 const wrapText=(text,font,maxWidth)=>{
  ctx.font=font;const words=String(text||'').split(/\s+/);const lines=[];let line='';
  for(const word of words){const test=line?line+' '+word:word;if(line&&ctx.measureText(test).width>maxWidth){lines.push(line);line=word}else line=test}
  if(line)lines.push(line);return lines;
 };
 let found=null;
 ctx.save();
   const titleSize=Math.max(14,Math.round((options.surahBannerFontSize||42)*(canvas.width/720))),bannerHeight=Math.round(titleSize*1.9);const bannerY=options.surahBannerPosition==='bottom'?canvas.height-bannerHeight:0;ctx.save();ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=8*canvas.width/720;ctx.fillStyle='#fff';ctx.textBaseline='middle';if(options.surahBannerCentered){ctx.textAlign='center';ctx.font='600 '+titleSize+'px "DM Sans", sans-serif';ctx.fillText(options.surahTitle||'',canvas.width/2,bannerY+bannerHeight/2,canvas.width*.9);ctx.restore()}else{ctx.direction='rtl';ctx.textAlign='left';ctx.font='400 '+titleSize+'px "Amoshref Thulth", Amiri, serif';ctx.fillText(options.surahTitle||'',canvas.width*.045,bannerY+bannerHeight/2,canvas.width*.43);ctx.textAlign='right';ctx.fillText(options.reciterName||'',canvas.width*.955,bannerY+bannerHeight/2,canvas.width*.43);ctx.restore()}
   
   if(verse){
    // Colour Tajweed words, once their page lettering has loaded.
    let words=null;
    const parts=options.showArabic&&verse.arabic&&options.tajweed?options.tajweed(verse.arabic):[];
    if(parts.length){
     const loaded=parts.map(([s,a,bare])=>{const w=globalThis.QuranMushaf?.tajweedWords(s,a);return w&&(bare?w.slice(0,-1):w)});
     if(loaded.every(Boolean))words=loaded.flat();
     else parts.forEach(([s,a])=>globalThis.QuranMushaf?.loadTajweed(s,a).then(()=>document.dispatchEvent(new CustomEvent('quran:tajweed-ready'))).catch(()=>{}));
    }
    const asked=options.subtitleStyle||'classic',style=(asked==='classic'||asked==='cinematic')&&!globalThis.document?.body?.classList.contains('is-owner')?'minimal':asked,scale=Math.min(canvas.width,canvas.height)/360;
    let arabic=options.showArabic?verse.arabic:'',english=options.showEnglish?verse.english:'';
    const oneLine=!!(options.oneLine&&arabic&&window.QuranSplit);
    const classic=style==='classic',minimal=style==='minimal',cinematic=style==='cinematic',glass=style==='glass',spotlight=style==='spotlight',lower=style==='lower',golden=style==='golden',night=style==='night',parchment=style==='parchment';
    const maxWidth=canvas.width*(minimal||glass||lower||golden||night||parchment?.78:.86),gap=(minimal?8:14)*scale,maxHeight=canvas.height-bannerHeight*2,ornament=classic?40*scale:0;
    const custom=options.textColor&&options.textColor.toLowerCase()!=='#ffffff'?options.textColor:null;
    let fit=1,arabicFont,englishFont,arabicLines,englishLines,arabicLineHeight,englishLineHeight,contentHeight;
    // Very long verses shrink until they fit on screen.
    do{
     const arabicSize=Math.max(14,Math.round((options.arabicFontSize||36)*scale*fit*(minimal?.82:lower?.72:1))),englishSize=Math.max(10,Math.round((options.englishFontSize||12)*scale*fit*(oneLine?1.25:1)));
     arabicFont=String(options.arabicFontWeight||400)+' '+arabicSize+'px '+(options.arabicFontFamily||'Amiri, serif');englishFont=(cinematic?'italic 500 ':minimal?'400 ':'500 ')+englishSize+'px "DM Sans", sans-serif';
     if(oneLine&&!words){
      // Only the line being recited, and its share of the translation.
      const font=arabicFont,fits=text=>{ctx.save();ctx.font=font;const wide=ctx.measureText(text).width;ctx.restore();return wide<=maxWidth};
      const piece=window.QuranSplit.at(verse.arabic,options.showEnglish?verse.english:'',fits,verse.time||0,verse.timing||{});
      found={fits,piece};
      const number=Number(verse.number);
      arabic=piece.arabic+(number>0&&piece.index===piece.count-1?' \u06DD'+String(number).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]):'');
      english=piece.english;
     }
     arabicLines=arabic?(oneLine?[arabic]:wrapText(arabic,arabicFont,maxWidth)):[];
     if(words){
      // Each word is one glyph in its own page's font.
      arabicLines=[];let row=[],wide=0;
      for(const word of words){ctx.font=arabicSize+'px '+word.family;const w=ctx.measureText(word.text).width+arabicSize*.12;if(row.length&&wide+w>maxWidth){arabicLines.push({row,wide});row=[];wide=0}row.push({...word,w});wide+=w}
      if(row.length)arabicLines.push({row,wide});
      // Which word is being recited, counting glyphs against the verse's timed words.
      let now=-1,translated=english;
      if((oneLine||options.highlightWord)&&window.QuranSplit){
       const plan=window.QuranSplit.schedule(verse.arabic,()=>true,verse.timing||{}),spoken=words.filter(w=>!w.end).length,time=verse.time||0;
       let at=0;
       for(const line of arabicLines)for(const word of line.row){
        if(word.end)continue;
        const t=plan.times[Math.round(at*(plan.times.length-1)/Math.max(1,spoken-1))];
        if(time>=t||at===0&&oneLine)now=at;
        word.at=at++;
       }
       if(oneLine){
        // Only the row being recited, and its share of the translation.
        let index=arabicLines.findIndex(line=>line.row.some(w=>w.at===now));if(index<0)index=0;
        if(arabicLines.length>1){const total=arabicLines.reduce((n,l)=>n+l.row.length,0);translated=window.QuranSplit.translation(english,arabicLines.map(l=>l.row.length/total))[index]}
        found={fits:()=>true,piece:{index,count:arabicLines.length,word:-1,words:[]}};
        arabicLines=[arabicLines[index]];english=translated;
       }
      }
      words.now=options.highlightWord?now:-1;
     }englishLines=english?wrapText(english,englishFont,maxWidth):[];
     arabicLineHeight=arabicSize*1.55;englishLineHeight=englishSize*1.45;
     contentHeight=(arabicLines.length?arabicLines.length*arabicLineHeight+gap:0)+(englishLines.length?englishLines.length*englishLineHeight+gap:0)+ornament*2;
     fit*=.92;
    }while(contentHeight>maxHeight&&fit>.3);
    const centerY=canvas.height*(Math.max(8,Math.min(92,Number(options.textPosition??72)))/100);
    let top=Math.max(bannerHeight,Math.min(centerY-contentHeight/2,canvas.height-contentHeight-(options.surahBannerPosition==='bottom'?bannerHeight:8*scale)));
    const middle=canvas.width/2;
    // Lower Third keeps the picture clear: it always sits near the bottom.
    if(lower)top=canvas.height-contentHeight-(options.surahBannerPosition==='bottom'?bannerHeight:0)-24*scale;
    const block=contentHeight-gap,panel=(x,y,w,h,r)=>{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)};
    if(glass){const x=canvas.width*.07,w=canvas.width*.86,y=top-14*scale,h=block+28*scale,sheen=ctx.createLinearGradient(0,y,0,y+h);sheen.addColorStop(0,'rgba(255,255,255,.26)');sheen.addColorStop(.45,'rgba(255,255,255,.1)');sheen.addColorStop(1,'rgba(255,255,255,.16)');ctx.save();panel(x,y,w,h,22*scale);ctx.fillStyle='rgba(12,18,20,.34)';ctx.fill();ctx.fillStyle=sheen;ctx.fill();ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=1.2*scale;ctx.stroke();ctx.restore()}
    if(spotlight){const cy=top+block/2,reach=Math.max(canvas.width*.85,block*1.1),light=ctx.createRadialGradient(middle,cy,0,middle,cy,reach);light.addColorStop(0,'rgba(0,0,0,.12)');light.addColorStop(.45,'rgba(0,0,0,.42)');light.addColorStop(1,'rgba(0,0,0,.88)');ctx.fillStyle=light;ctx.fillRect(0,0,canvas.width,canvas.height)}
    if(lower){const x=canvas.width*.04,w=canvas.width*.92,y=top-10*scale,h=block+20*scale;ctx.save();panel(x,y,w,h,8*scale);ctx.fillStyle='rgba(0,0,0,.72)';ctx.fill();ctx.clip();ctx.fillStyle='#d9b45a';ctx.fillRect(x,y,4*scale,h);ctx.restore()}
    if(golden||night||parchment){
     const x=canvas.width*.07,w=canvas.width*.86,y=top-14*scale,h=block+28*scale;ctx.save();
     if(golden){ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#d9b45a';ctx.lineWidth=1.2*scale;ctx.strokeRect(x,y,w,h)}
     if(night){ctx.fillStyle='rgba(0,0,0,.8)';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#c9a24b';ctx.lineWidth=1.2*scale;ctx.strokeRect(x,y,w,h);
      // Heavier gold brackets on the four corners.
      const arm=16*scale,out=3*scale;ctx.strokeStyle='#e8c56b';ctx.lineWidth=3*scale;[[x-out,y-out,1,1],[x+w+out,y-out,-1,1],[x-out,y+h+out,1,-1],[x+w+out,y+h+out,-1,-1]].forEach(([cx,cy,dx,dy])=>{ctx.beginPath();ctx.moveTo(cx,cy+arm*dy);ctx.lineTo(cx,cy);ctx.lineTo(cx+arm*dx,cy);ctx.stroke()})}
     if(parchment){panel(x,y,w,h,8*scale);ctx.fillStyle='#f3e7cc';ctx.fill();ctx.strokeStyle='#8a6a2f';ctx.lineWidth=2*scale;ctx.stroke();panel(x+4*scale,y+4*scale,w-8*scale,h-8*scale,5*scale);ctx.lineWidth=scale;ctx.stroke()}
     ctx.restore()}
    // A gold rule with a small diamond in the middle.
    const rule=y=>{const half=canvas.width*.27,gold=ctx.createLinearGradient(middle-half,0,middle+half,0);gold.addColorStop(0,'rgba(217,183,106,0)');gold.addColorStop(.5,'#e6c675');gold.addColorStop(1,'rgba(217,183,106,0)');ctx.save();ctx.shadowBlur=4*scale;ctx.fillStyle=gold;ctx.fillRect(middle-half,y,half-9*scale,1.3*scale);ctx.fillRect(middle+9*scale,y,half-9*scale,1.3*scale);ctx.translate(middle,y+.65*scale);ctx.rotate(Math.PI/4);ctx.fillStyle='#e6c675';ctx.fillRect(-3.2*scale,-3.2*scale,6.4*scale,6.4*scale);ctx.restore()};
    if(classic){const shade=ctx.createRadialGradient(middle,top+contentHeight/2,0,middle,top+contentHeight/2,Math.max(canvas.width*.7,contentHeight));shade.addColorStop(0,'rgba(0,0,0,.45)');shade.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=shade;ctx.fillRect(0,0,canvas.width,canvas.height)}
    // The cinematic shade sits behind the ayah and translation, fading out above and below them.
    if(cinematic){const edge=80*scale,from=top-edge,height=contentHeight+edge*2,soft=edge/height,fade=ctx.createLinearGradient(0,from,0,from+height);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(soft,'rgba(0,0,0,.72)');fade.addColorStop(1-soft,'rgba(0,0,0,.72)');fade.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=fade;ctx.fillRect(0,from,canvas.width,height)}
    const motion=options.appear?options.appear(found?.piece?found.piece.index:0):null,alpha=motion?motion.alpha:1;
    if(motion){ctx.globalAlpha=alpha;ctx.translate(0,motion.rise)}
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor=cinematic?'rgba(0,0,0,1)':'rgba(0,0,0,.85)';ctx.shadowBlur=(cinematic?5:minimal?3:8)*scale;if(cinematic)ctx.shadowOffsetX=ctx.shadowOffsetY=4*scale;
    if(classic){rule(top+6*scale);top+=ornament}
    if(spotlight){ctx.shadowColor='rgba(255,255,255,.6)';ctx.shadowBlur=11*scale}
    if(golden){ctx.shadowColor='rgba(242,207,115,.6)';ctx.shadowBlur=9*scale}
    // Dark ink on cream needs no shadow.
    if(parchment)ctx.shadowColor='transparent';
    if(arabicLines.length){ctx.direction='rtl';ctx.font=arabicFont;ctx.fillStyle=parchment?'#2a2013':custom||(cinematic?'#ffe9bd':golden?'#f2cf73':'#ffffff');if(!words)arabicLines.forEach((line,i)=>ctx.fillText(line,middle,top+arabicLineHeight*(i+.5),maxWidth));
     else{
      const size=parseInt(arabicFont.split(' ')[1],10),ink=parchment?null:custom||(cinematic?'#ffe9bd':golden?'#f2cf73':'#ffffff');
      arabicLines.forEach((line,i)=>{
       const y=top+arabicLineHeight*(i+.5);
       let x=middle+line.wide/2;
       for(const word of line.row){
        if(word.at!==undefined&&word.at===words.now){ctx.save();ctx.shadowColor='transparent';panel(x-word.w,y-arabicLineHeight*.46,word.w,arabicLineHeight*.92,8*scale);ctx.fillStyle=parchment?'rgba(164,72,15,.18)':'rgba(245,196,81,.38)';ctx.fill();ctx.restore()}
        x-=word.w;
       }
       const art=window.QuranLocalRenderer.tajweedRow(line,size,arabicLineHeight,ink);
       ctx.drawImage(art,middle-art.width/2,y-art.height/2);
      });
     }
     const piece=found?.piece;
     if(options.highlightWord&&piece&&piece.word>=0&&verse.timing){
      // Paint the line again in gold, showing only the word being recited (the line reads right to left).
      const wide=ctx.measureText(arabic).width,squeeze=Math.min(1,maxWidth/wide),right=middle+wide*squeeze/2;
      const before=piece.words.slice(0,piece.word).join(' '),through=piece.words.slice(0,piece.word+1).join(' ');
      const to=right-(before?ctx.measureText(before+' ').width:0)*squeeze,from=right-ctx.measureText(through).width*squeeze;
      ctx.save();ctx.beginPath();ctx.rect(from,top,to-from,arabicLineHeight);ctx.clip();ctx.shadowBlur=0;ctx.shadowOffsetX=ctx.shadowOffsetY=0;ctx.fillStyle=parchment?'#a4480f':golden?'#ffffff':'#f5c451';ctx.fillText(arabic,middle,top+arabicLineHeight*.5,maxWidth);ctx.restore();
     }
     top+=arabicLines.length*arabicLineHeight+gap}
    ctx.shadowColor='rgba(0,0,0,.95)';ctx.shadowBlur=(minimal?3:cinematic?4:6)*scale;if(cinematic)ctx.shadowOffsetX=ctx.shadowOffsetY=3*scale;
    if(englishLines.length){ctx.direction='ltr';ctx.font=englishFont;ctx.fillStyle=parchment?'#2a2013':custom||(classic?'#f3e3bb':'#f4f2ea');if(parchment)ctx.shadowColor='transparent';if(minimal)ctx.globalAlpha=.85*alpha;englishLines.forEach((line,i)=>ctx.fillText(line,middle,top+englishLineHeight*(i+.5),maxWidth));ctx.globalAlpha=alpha;top+=englishLines.length*englishLineHeight+gap}
    if(classic)rule(top+8*scale);
    ctx.shadowBlur=0;ctx.shadowOffsetX=ctx.shadowOffsetY=0;
   }
 ctx.restore();
 return found;
};

/* One row of colour Tajweed words. The lettering is black; on a video the black becomes the
   subtitle colour and the grey (silent letters) stays a softer shade of it, while the Tajweed colours stay. */
window.QuranLocalRenderer.tajweedRow=(()=>{
 const cache=new Map();
 return(line,size,height,ink)=>{
  const key=[line.row.map(w=>w.family+w.text).join(' '),size,ink].join('|');
  if(cache.has(key))return cache.get(key);
  const art=document.createElement('canvas');art.width=Math.ceil(line.wide+size);art.height=Math.ceil(height*1.5);
  const ctx=art.getContext('2d',{willReadFrequently:true});ctx.textBaseline='middle';ctx.textAlign='right';ctx.direction='rtl';
  let x=art.width/2+line.wide/2;
  const signs=[];
  for(const word of line.row){ctx.font=size+'px '+word.family;ctx.fillStyle='#000';if(word.end)signs.push([word,x]);else ctx.fillText(word.text,x,art.height/2);x-=word.w}
  if(ink){
   const probe=document.createElement('canvas').getContext('2d');probe.fillStyle=ink;
   const hex=probe.fillStyle,rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
   const image=ctx.getImageData(0,0,art.width,art.height),d=image.data;
   for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const high=Math.max(d[i],d[i+1],d[i+2]),low=Math.min(d[i],d[i+1],d[i+2]);
    // Neutral pixels are lettering; coloured ones are lightened a little to show on dark pictures.
    if(high-low<40){const shade=high<80?1:.68;for(let c=0;c<3;c++)d[i+c]=rgb[c]*shade}
    else for(let c=0;c<3;c++)d[i+c]+=(255-d[i+c])*.18;
   }
   ctx.putImageData(image,0,0);
  }
  for(const [word,at] of signs){ctx.font=size+'px '+word.family;ctx.fillStyle='#000';ctx.fillText(word.text,at,art.height/2)}
  if(cache.size>40)cache.delete(cache.keys().next().value);
  cache.set(key,art);
  return art;
 };
})();
