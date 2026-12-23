/* Azkar video creator. Keeps the Quran video editor and renderer workflow separate. */
(function(){
 const $=id=>document.getElementById(id);
 const selected=new Set(), media=[], category=$("azkar-video-category"), chapter=$("azkar-video-chapter"), entriesHost=$("azkar-video-entries");
 let previewTimer=null,previewIndex=0,previewVideo=null,previewUrl=null,previewAudio=null,previewAudioUrl=null,generatedUrl=null;
 const all=()=>window.AzkarData?.entries||[];
 const categories=()=>window.AzkarData?.categories||[];
 const visible=()=>all().filter(e=>(category.value==="all"||e.categories.includes(category.value))&&(category.value!=="hisnul-muslim"||!chapter||chapter.value==="all"||e.chapter===chapter.value));
 const formatDuration=seconds=>{const n=Math.max(0,Math.round(seconds));return n>=3600?Math.floor(n/3600)+"h "+Math.floor(n%3600/60)+"m":n>=60?Math.floor(n/60)+"m "+n%60+"s":n+"s"};
 function updateSelectionSummary(){const n=chosen().length,seconds=Math.max(3,Math.min(30,Number($("azkar-video-seconds").value)||6));const el=$("azkar-video-selection-summary");if(el)el.textContent=n+" remembrances selected · estimated video length "+formatDuration(n*seconds)+" at "+seconds+" seconds each."; }
 function status(message,error=false){const el=$("azkar-video-export-status");if(el){el.textContent=message;el.style.color=error?"#a34a3b":""}}
 function chosen(){return all().filter(e=>selected.has(e.id))}
 function renderEntries(){
  entriesHost.replaceChildren();
  visible().forEach(e=>{
   const label=document.createElement("label");label.className="azkar-video-entry-option";
   const check=document.createElement("input");check.type="checkbox";check.checked=selected.has(e.id);check.addEventListener("change",()=>{check.checked?selected.add(e.id):selected.delete(e.id);updatePreview()});
   const text=document.createElement("span"),title=document.createElement("b"),detail=document.createElement("small");title.textContent=e.title;detail.textContent=(e.chapter?e.chapter+" · ":"")+e.translation+(e.count>1?" · Repeat "+e.count+" times":"");text.append(title,detail);label.append(check,text);entriesHost.append(label);
  });
  if(!entriesHost.children.length){const p=document.createElement("p");p.className="hint";p.textContent="No Azkar entries are currently available in this selection.";entriesHost.append(p)}
  updateSelectionSummary();
 }
 function populateCategories(){categories().forEach(c=>{const o=document.createElement("option");o.value=c.id;o.textContent=c.name;category.append(o)});populateChapters()}
 function populateChapters(){if(!chapter)return;const names=[...new Set(all().filter(e=>e.categories.includes("hisnul-muslim")).map(e=>e.chapter).filter(Boolean))];names.sort((a,b)=>{const ea=all().find(e=>e.chapter===a&&e.categories.includes("hisnul-muslim")),eb=all().find(e=>e.chapter===b&&e.categories.includes("hisnul-muslim"));return (ea?.chapterOrder||0)-(eb?.chapterOrder||0)});chapter.replaceChildren(new Option("All chapters","all"));names.forEach(name=>chapter.add(new Option(name,name)));}
 function updatePreview(){
  const items=chosen(),entry=items[previewIndex%Math.max(1,items.length)];
  $("azkar-video-arabic").textContent=entry?.arabic||"Select an Azkar to preview";
  $("azkar-video-translation").textContent=$("azkar-video-show-translation").checked?(entry?.translation||""):"";
  $("azkar-video-counter").textContent=items.length?(previewIndex%items.length+1)+" / "+items.length:"0 / 0";
  const chapterLabel=$("azkar-video-chapter-preview"),repeatLabel=$("azkar-video-repeat-preview");if(chapterLabel)chapterLabel.textContent=entry?.chapter||"";if(repeatLabel)repeatLabel.textContent=entry?.count>1?"Repeat "+entry.count+" times":"";
  updateSelectionSummary();
  const portrait=$("azkar-video-aspect").value==="portrait";$("azkar-video-canvas").dataset.ratio=portrait?"portrait":"landscape";$("azkar-video-aspect-label").textContent=portrait?"9:16":"16:9";
  $("azkar-video-arabic").style.fontSize=$("azkar-video-arabic-size").value+"px";
 }
 function stopPreview(){if(previewTimer)clearInterval(previewTimer);previewTimer=null;if(previewVideo){previewVideo.pause();previewVideo.remove();previewVideo=null}if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}if(previewAudio){previewAudio.pause();previewAudio.currentTime=0;previewAudio=null}if(previewAudioUrl){URL.revokeObjectURL(previewAudioUrl);previewAudioUrl=null}$("azkar-video-preview").textContent="▶ Preview video"}
 function startPreview(){
  const items=chosen();if(!items.length){status("Select at least one remembrance before previewing.",true);return}
  if(!media.length){status("Choose a background image or video before previewing.",true);return}
  stopPreview();previewIndex=0;const backdrop=$("azkar-video-backdrop"),type=$("azkar-video-background").value;
  const show=()=>{const file=media[previewIndex%media.length];if(type==="video"){if(!previewVideo){previewVideo=document.createElement("video");previewVideo.muted=true;previewVideo.loop=true;previewVideo.playsInline=true;previewVideo.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0";$("azkar-video-canvas").prepend(previewVideo)}if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);previewVideo.src=previewUrl;previewVideo.play().catch(()=>{});backdrop.style.backgroundImage="none"}else{backdrop.style.backgroundImage='url("'+URL.createObjectURL(file)+'")';if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=backdrop.style.backgroundImage.slice(5,-2)}updatePreview()};
  show();const audioFile=$("azkar-video-audio").files[0];if(audioFile){previewAudioUrl=URL.createObjectURL(audioFile);previewAudio=new Audio(previewAudioUrl);previewAudio.play().catch(()=>{});}$("azkar-video-preview").textContent="■ Stop preview";$("azkar-video-preview-status").textContent="Preview playing";
  previewTimer=setInterval(()=>{previewIndex=(previewIndex+1)%items.length;show()},Math.max(3,Math.min(30,Number($("azkar-video-seconds").value)||6))*1000);
 }
 async function nativeDownload(blob,name){
  const plugin=window.Capacitor?.Plugins?.Downloads;if(!plugin)throw new Error("Native Downloads is unavailable in this app build.");
  const size=1048576;let saved;
  for(let start=0;start<blob.size;start+=size){
   const data=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=()=>reject(fr.error);fr.readAsDataURL(blob.slice(start,start+size))});
   saved=await plugin.saveVideo({name,mimeType:blob.type.split(";")[0],uri:saved?.uri,data:data.slice(data.lastIndexOf(",")+1),done:start+size>=blob.size});
  }
  if(Number(saved?.bytes)!==blob.size)throw new Error("Android could not verify the saved video.");
 }
 async function generate(){
  const items=chosen();if(!items.length)throw new Error("Select at least one remembrance.");
  if(!media.length)throw new Error("Choose at least one background file.");
  stopPreview();const type=$("azkar-video-background").value,seconds=Math.max(3,Math.min(30,Number($("azkar-video-seconds").value)||6)),portrait=$("azkar-video-aspect").value==="portrait";
  const w=portrait?720:1280,h=portrait?1280:720,total=items.length*seconds;
  status("Preparing background media…");
  const videos=[],images=[],urls=[];
  if(type==="video"){
   for(const file of media){const v=document.createElement("video");v.muted=true;v.loop=true;v.playsInline=true;const url=URL.createObjectURL(file);urls.push(url);v.src=url;await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=()=>reject(new Error("Could not load one of the background videos. Try MP4 (H.264)."));v.load()});videos.push(v)}
  }else{
   for(const file of media){const url=URL.createObjectURL(file);urls.push(url);const img=new Image();img.src=url;await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error("Could not load one of the background images."))});images.push(img)}
  }
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d"),stream=canvas.captureStream(30);
  const audioFile=$("azkar-video-audio").files[0];let audioContext=null,audioSource=null,audioDestination=null;
  if(audioFile){audioContext=new AudioContext();const buffer=await audioContext.decodeAudioData(await audioFile.arrayBuffer());audioDestination=audioContext.createMediaStreamDestination();audioDestination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));audioSource=audioContext.createBufferSource();audioSource.buffer=buffer;audioSource.connect(audioDestination)}
  const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw new Error("This browser cannot record video. Please update Chrome.");
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000});const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const draw=elapsed=>{
   const index=Math.min(items.length-1,Math.floor(elapsed/seconds)),item=items[index],backgroundIndex=index%media.length,background=type==="video"?videos[backgroundIndex]:images[backgroundIndex];
   if(type==="video"){if(background.readyState>=2){const scale=Math.max(w/background.videoWidth,h/background.videoHeight),bw=background.videoWidth*scale,bh=background.videoHeight*scale;ctx.drawImage(background,(w-bw)/2,(h-bh)/2,bw,bh)}else{ctx.fillStyle="#102117";ctx.fillRect(0,0,w,h)}}else{const scale=Math.max(w/background.naturalWidth,h/background.naturalHeight),bw=background.naturalWidth*scale,bh=background.naturalHeight*scale;ctx.drawImage(background,(w-bw)/2,(h-bh)/2,bw,bh)}
   window.QuranLocalRenderer.drawText(ctx,canvas,{arabic:item.arabic,english:$("azkar-video-show-translation").checked?item.translation:""},{subtitleStyle:$("azkar-video-style").value,showArabic:true,showEnglish:$("azkar-video-show-translation").checked,arabicFontSize:Number($("azkar-video-arabic-size").value),arabicFontWeight:400,englishFontSize:18,textColor:"#FFFFFF",aspectRatio:portrait?"portrait":"landscape",textPosition:58,surahTitle:"أذكار",reciterName:"",surahBannerPosition:"top",surahBannerFontSize:42,sourceVolume:0});
   ctx.save();ctx.textAlign="center";ctx.fillStyle="#f1d99f";ctx.shadowColor="rgba(0,0,0,.8)";ctx.shadowBlur=8;ctx.font="600 "+Math.round(w*.021)+"px sans-serif";if(item.chapter)ctx.fillText(item.chapter,w/2,Math.round(h*.085),w*.86);if(item.count>1){ctx.font="500 "+Math.round(w*.016)+"px sans-serif";ctx.fillText("Repeat "+item.count+" times",w/2,Math.round(h*.94),w*.8)}ctx.restore();
  };
  try{
   if(type==="video")await Promise.all(videos.map(v=>v.play().catch(()=>{throw new Error("A background video could not start. Use MP4 (H.264).")})));
   if(audioContext)await audioContext.resume();
   let wake=null;if(navigator.wakeLock?.request){try{wake=await navigator.wakeLock.request("screen")}catch(e){}}
   const start=performance.now();let raf=0;const tick=()=>{const elapsed=(performance.now()-start)/1000;draw(Math.min(total-.01,elapsed));const pct=Math.min(100,elapsed/total*100);status("Rendering video… "+Math.round(pct)+"%");if(elapsed<total)raf=requestAnimationFrame(tick)};
   draw(0);recorder.start(1000);if(audioSource)audioSource.start();tick();
   await new Promise(resolve=>setTimeout(resolve,total*1000+200));cancelAnimationFrame(raf);
   await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});
   const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error("The browser returned an empty video. Try fewer remembrances.");
   const filename="azkar-video-"+new Date().toISOString().replace(/[:.]/g,"-")+".webm";
   if(window.QuranLocalStore)await QuranLocalStore.put({id:"azkar-export-"+Date.now(),kind:"export",name:filename,type:mime,updatedAt:Date.now(),blob,duration:total,category:"azkar"});
   if(generatedUrl)URL.revokeObjectURL(generatedUrl);generatedUrl=URL.createObjectURL(blob);
   const host=$("azkar-video-download");host.replaceChildren();const link=document.createElement("a");link.className="render-download";link.href=generatedUrl;link.download=filename;link.textContent="⬇ Download Azkar video ("+Math.round(blob.size/1048576)+" MB)";link.onclick=async event=>{if(window.Capacitor?.isNativePlatform?.()){event.preventDefault();try{await nativeDownload(blob,filename);status("Video verified in your phone Downloads folder.")}catch(error){status(error.message,true)}}};host.append(link);
   status("Video generated successfully. Use Download Azkar video to save it.");
   if(wake)await wake.release().catch(()=>{});return blob;
  }finally{videos.forEach(v=>v.pause());urls.forEach(u=>URL.revokeObjectURL(u));stream.getTracks().forEach(t=>t.stop());if(audioDestination)audioDestination.stream.getTracks().forEach(t=>t.stop());if(audioContext)await audioContext.close().catch(()=>{})}
 }
 populateCategories();renderEntries();category.addEventListener("change",()=>{if(chapter)$("azkar-video-chapter-group").hidden=category.value!=="hisnul-muslim";renderEntries();updatePreview()});if(chapter)chapter.addEventListener("change",()=>{renderEntries();updatePreview()});
 $("azkar-video-select-all").addEventListener("click",()=>{visible().forEach(e=>selected.add(e.id));renderEntries();updatePreview()});
 $("azkar-video-clear").addEventListener("click",()=>{visible().forEach(e=>selected.delete(e.id));renderEntries();updatePreview()});
 $("azkar-video-seconds").addEventListener("input",updateSelectionSummary);$("azkar-video-aspect").addEventListener("change",updatePreview);$("azkar-video-show-translation").addEventListener("change",updatePreview);$("azkar-video-arabic-size").addEventListener("input",updatePreview);
 $("azkar-video-media").addEventListener("change",e=>{media.splice(0,media.length,...Array.from(e.target.files||[]));$("azkar-video-media-label").textContent=media.length+" background file(s) selected.";updatePreview()});
 $("azkar-video-background").addEventListener("change",e=>{$("azkar-video-media").accept=e.target.value==="video"?"video/*":"image/jpeg,image/png,image/webp";$("azkar-video-media").value="";media.length=0;$("azkar-video-media-label").textContent=e.target.value==="video"?"Choose one or more videos.":"Choose one or more images.";stopPreview()});
 $("azkar-video-preview").addEventListener("click",()=>previewTimer?stopPreview():startPreview());
 $("azkar-video-generate").addEventListener("click",async()=>{const b=$("azkar-video-generate");b.disabled=true;b.textContent="Rendering…";try{await generate()}catch(e){status(e.message||"Could not generate the Azkar video.",true)}finally{b.disabled=false;b.textContent="✦ Generate Azkar video"}});
 document.addEventListener("viewchange",e=>{if(e.detail!=="azkarstudio")stopPreview()});
 updatePreview();
})();