const $=s=>document.querySelector(s);const $$=s=>document.querySelectorAll(s);
const mediaPanel=$('#media-panel-content');const mediaControls=$('.settings-panel .field-group');if(mediaPanel&&mediaControls)mediaPanel.append(mediaControls);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const VIEW_TITLES={home:'Home',stage2:'Hifz & Reading Plans',stage3:'Prayer & Qibla',downloads:'Downloads',stage4:'Ramadan',circles:'Study Circles',quran:'Quran',reader:'Quran',listen:'Listen',azkar:'Azkar & Dua',hadith:'Hadith',hadithstudio:'Hadith Video',names:'99 Names of Allah',zakat:'Zakat calculator',profile:'My profile',studio:'Studio',media:'My media',quranvideo:'Quran Video',azkarstudio:'Azkar & Dua Video',duastudio:'Dua Video',projects:'My projects',reciters:'Reciter library',appsettings:'Settings',settings:'Video settings'};
function show(view){if(view!=='studio')stopContinuousPlayback();Object.keys(VIEW_TITLES).forEach(v=>$('#'+v+'-view')?.classList.toggle('hidden',v!==view));$('#editor-view').classList.add('hidden');$('#page-title').textContent=VIEW_TITLES[view];$$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.view===view||(n.dataset.view==='studio'&&(view==='quranvideo'||view==='azkarstudio'||view==='duastudio'))));document.body.dataset.view=view;document.dispatchEvent(new CustomEvent('viewchange',{detail:view}))}
$$('.nav').forEach(n=>n.addEventListener('click',()=>n.dataset.view==='listen'?n.dispatchEvent(new CustomEvent('listen',{bubbles:true})):show(n.dataset.view)));
// Android app only: the WebView cannot download blob links, so write the file natively, 1 MB at a time.
async function saveToAndroidDownloads(blob,name,onProgress=()=>{}){
 const plugin=window.Capacitor?.Plugins?.Downloads;
 if(!plugin)throw new Error('This app build cannot save files. Install the latest version.');
 const mimeType=(blob.type||'video/webm').split(';')[0],size=1048576;let uri,saved;
 for(let start=0;start<blob.size;start+=size){
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error||new Error('Could not read the video'));reader.readAsDataURL(blob.slice(start,start+size))});
  saved=await plugin.saveVideo({name,mimeType,uri,data:dataUrl.slice(dataUrl.lastIndexOf(',')+1),done:start+size>=blob.size});
  uri=saved.uri;onProgress(Math.round(Math.min(blob.size,start+size)/blob.size*100));
 }
 if(Number(saved?.bytes)!==blob.size)throw new Error('Android could not verify the complete video in Downloads.');
}
function refreshGeneratedVideoLibrary(records){
 const host=$('#generated-video-library');if(!host)return;
 const exports=records.filter(x=>x.kind==='export'&&x.blob&&x.blob.size>0).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 host.replaceChildren();
 if(!exports.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='No generated videos saved in this app yet. Generate a video and it will appear here.';host.append(empty);return}
 exports.forEach(item=>{
  const card=document.createElement('article');card.className='generated-video-card';
  const title=document.createElement('b');title.textContent=item.name||'Quran video';
  const meta=document.createElement('small');meta.textContent=Math.max(1,Math.round(item.blob.size/1048576))+' MB · '+new Date(item.updatedAt||Date.now()).toLocaleString();
  const player=document.createElement('video');player.controls=true;player.playsInline=true;player.preload='metadata';player.style.cssText='width:100%;max-height:320px;background:#000;border-radius:10px';const url=URL.createObjectURL(item.blob);player.src=url;
  const download=document.createElement('button');download.type='button';download.className='secondary';download.textContent='Download to device';
  download.onclick=async()=>{download.disabled=true;download.textContent='Saving…';try{
   if(window.Capacitor?.isNativePlatform?.()){await saveToAndroidDownloads(item.blob,item.name||'quran-video.webm');setStatus('Verified in Downloads/Quran Studio.')}
   else{const a=document.createElement('a');a.href=url;a.download=item.name||'quran-video.webm';document.body.append(a);a.click();a.remove();setStatus('Download started. Check your device Downloads folder.')}
   download.textContent='Saved to device';
  }catch(error){download.textContent='Try download again';setStatus('Could not save video: '+(error.message||error),true)}finally{download.disabled=false}};
  card.append(title,meta,player,download);host.append(card);
 });
}
$('#open-editor').onclick=()=>{$('#quranvideo-view').classList.add('hidden');$('#editor-view').classList.remove('hidden');$('#page-title').textContent='Advanced editor'};
$('#back-studio').onclick=()=>show('quranvideo');$('#new-project').onclick=()=>show('studio');
const fileInput=$('#video-file');
let activeBackgroundFile=null,activeBackgroundId=null,activeBackgroundUrl=null,activeBackgroundImages=[],activeBackgroundFiles=[],activePreviewImageUrls=[],activePreviewImageIndex=0;
function updateBackgroundMode(){
 const type=$('#background-type')?.value||'video';
 const showVideo=type==='video'||type==='mixed',showImages=type==='image'||type==='mixed';
 document.querySelectorAll('.upload-zone[for="video-file"],.footage-library:not(.image-library),#selected-video-list,#file-name').forEach(el=>el.style.display=showVideo?'':'none');
 document.querySelectorAll('.image-upload-zone,.image-library,#image-count').forEach(el=>el.style.display=showImages?'':'none');
 const video=$('#uploaded-video'),image=$('#image-preview-layer');
 if(video)video.style.display=(type==='video'||type==='mixed')&&activeBackgroundFile?'':'none';
 if(image)image.style.display=(type==='image'||type==='mixed')&&activeBackgroundImages.length?'':'none';
 const empty=$('.canvas-empty');if(empty)empty.style.display=(!activeBackgroundFile&&!activeBackgroundImages.length)?'':'none';
}
$('#background-type').addEventListener('change',updateBackgroundMode);
document.querySelectorAll('[data-background-mode]').forEach(button=>button.addEventListener('click',()=>{const mode=button.dataset.backgroundMode;$('#background-type').value=mode;$('#background-type').dispatchEvent(new Event('change'));}));
function syncBackgroundModeButtons(){document.querySelectorAll('[data-background-mode]').forEach(button=>{const active=button.dataset.backgroundMode===$('#background-type').value;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});}
$('#background-type').addEventListener('change',syncBackgroundModeButtons);syncBackgroundModeButtons();updateBackgroundMode();
function attachBackground(file,id=null){activeBackgroundFile=file;activeBackgroundId=id;$('#file-name').textContent=file.name;const url=URL.createObjectURL(file);if(activeBackgroundUrl)URL.revokeObjectURL(activeBackgroundUrl);activeBackgroundUrl=url;let video=$('#uploaded-video');if(!video){video=document.createElement('video');video.id='uploaded-video';video.muted=true;video.loop=true;video.playsInline=true;video.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';$('#canvas').prepend(video)}video.src=url;video.play().catch(()=>{});$('.canvas-empty').style.display='none'}
async function refreshFootageLibrary(){
 const all=await QuranLocalStore.all(),host=$('#footage-list'),imageHost=$('#image-library-list');
 refreshGeneratedVideoLibrary(all);
 const render=(target,items,kind)=>{if(!target)return;target.querySelectorAll('img').forEach(img=>URL.revokeObjectURL(img.src));target.replaceChildren();if(!items.length){const p=document.createElement('p');p.className='hint';p.textContent='Nothing saved here yet. Upload files to build your library.';target.append(p);return}items.forEach(item=>{const row=document.createElement('label');row.className='footage-item';const check=document.createElement('input');check.type='checkbox';check.className=kind==='footage'?'saved-video-check':'saved-image-check';check.value=item.id;const info=document.createElement('span');info.className='footage-info';const name=document.createElement('b');name.textContent=item.name;const size=document.createElement('small');size.textContent=item.blob.size?Math.max(1,Math.round(item.blob.size/1048576))+' MB':'Saved locally';info.append(name,size);if(kind==='image'){const thumb=document.createElement('img');thumb.src=URL.createObjectURL(item.blob);thumb.alt=item.name;thumb.loading='lazy';row.title=item.name;row.append(check,thumb)}else row.append(check,info);target.append(row)})};
 render(host,all.filter(x=>x.kind==='footage'&&x.blob).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)),'footage');
 render(imageHost,all.filter(x=>x.kind==='background-image'&&x.blob).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)),'image');
}
window.addEventListener('quranstorechange',()=>{refreshFootageLibrary().catch(error=>console.warn('Could not refresh saved project library',error))});
$('#image-files').addEventListener('change',async e=>{
 stopContinuousPlayback();
 const files=Array.from(e.target.files||[]).filter(f=>['image/jpeg','image/png','image/webp'].includes(f.type));
 if(files.length>20)setStatus('You can select up to 20 images. The first 20 will be used.',true);
 activeBackgroundImages=await usableImages(files.slice(0,20));
 $('#image-count').textContent=activeBackgroundImages.length+' image'+(activeBackgroundImages.length===1?'':'s')+' selected · repeats automatically for every ayah';
 $('#background-type').value=activeBackgroundFiles.length?'mixed':'image';const video=$('#uploaded-video');if(video){video.pause();video.style.display='none'}
 const old=$('#image-preview-layer');if(old){if(old.dataset.url)URL.revokeObjectURL(old.dataset.url);old.remove()}
 if(activeBackgroundImages.length){
  activePreviewImageUrls.forEach(url=>URL.revokeObjectURL(url));activePreviewImageUrls=activeBackgroundImages.map(file=>URL.createObjectURL(file));activePreviewImageIndex=0;const layer=document.createElement('img');layer.id='image-preview-layer';layer.alt='Selected background image';layer.src=activePreviewImageUrls[0];layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';$('#canvas').prepend(layer);$('.canvas-empty').style.display='none';
  try{for(const file of activeBackgroundImages)await QuranLocalStore.put({id:'background-image-'+file.name+'-'+file.size,kind:'background-image',name:file.name,type:file.type,updatedAt:Date.now(),blob:file});await refreshFootageLibrary()}catch(error){console.warn('Could not save image library',error)}
 }else $('#image-count').textContent='No background images selected';updateBackgroundMode();
});
fileInput.addEventListener('change',async()=>{
 const files=Array.from(fileInput.files||[]).filter(f=>f.type.startsWith('video/')||/\.(mp4|mov|webm|m4v)$/i.test(f.name));
 if(!files.length)return;
 activeBackgroundFiles=files;
 activeBackgroundFile=files[0];
 activeBackgroundId=null;
 attachBackground(files[0]);if(activeBackgroundImages.length&&$('#background-type').value==='image')$('#background-type').value='mixed';updateBackgroundMode();
 $('#file-name').textContent=files.length+' video'+(files.length===1?'':'s')+' selected · clips rotate automatically';
 const list=$('#selected-video-list');list.replaceChildren();
 files.forEach((file,index)=>{const row=document.createElement('div');row.className='selected-video-item';const name=document.createElement('span');name.textContent=(index+1)+'. '+file.name;const size=document.createElement('small');size.textContent=Math.max(1,Math.round(file.size/1048576))+' MB';row.append(name,size);list.append(row)});const videoTrack=$('.video-track');if(videoTrack){videoTrack.replaceChildren();files.forEach((file,index)=>{const clip=document.createElement('span');clip.className='timeline-clip';clip.textContent=(index+1)+' · '+file.name;videoTrack.append(clip)})}
 try{for(const f of files){const record={id:'footage-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),kind:'footage',name:f.name,type:f.type,updatedAt:Date.now(),blob:f};await QuranLocalStore.put(record)}await refreshFootageLibrary();setStatus(files.length+' background video'+(files.length===1?'':'s')+' loaded. They will rotate through the ayahs in order.')}
 catch(e){setStatus('Videos loaded for this session, but some could not be saved to your device library.',true)}
});
(async()=>{try{let items=(await QuranLocalStore.all()).filter(x=>x.kind==='footage'&&x.blob).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));if(!items.length){const legacy=await QuranLocalStore.get('active-background');if(legacy?.blob){const migrated={id:'footage-migrated-'+Date.now(),kind:'footage',name:legacy.name,type:legacy.type,updatedAt:legacy.updatedAt||Date.now(),blob:legacy.blob};await QuranLocalStore.put(migrated);await QuranLocalStore.remove('active-background');items=[migrated]}}if(items.length){const saved=items[0];$('#background-type').value='video';attachBackground(new File([saved.blob],saved.name,{type:saved.type||'video/mp4'}),saved.id)}await refreshFootageLibrary()}catch(e){console.warn('Could not restore local footage library',e)}})();
$('#use-saved-videos').onclick=async()=>{const ids=Array.from(document.querySelectorAll('.saved-video-check:checked')).map(x=>x.value);if(!ids.length)return setStatus('Select one or more saved videos first.',true);const all=await QuranLocalStore.all();activeBackgroundFiles=all.filter(x=>ids.includes(x.id)&&x.blob).map(x=>new File([x.blob],x.name,{type:x.type||x.blob.type||'video/mp4'}));activeBackgroundFile=activeBackgroundFiles[0]||null;if(activeBackgroundFile)attachBackground(activeBackgroundFile);$('#background-type').value=$('#background-type').value==='image'?'mixed':'video';$('#file-name').textContent=activeBackgroundFiles.length+' saved video(s) selected';updateBackgroundMode();setStatus('Saved videos selected for this project.')};
$('#use-saved-images').onclick=async()=>{
 stopContinuousPlayback();const ids=Array.from(document.querySelectorAll('.saved-image-check:checked')).map(x=>x.value);if(!ids.length)return setStatus('Select one or more saved images first.',true);const all=await QuranLocalStore.all();activeBackgroundImages=all.filter(x=>ids.includes(x.id)&&x.blob).map(x=>new File([x.blob],x.name,{type:x.type||x.blob.type||'image/jpeg'})).slice(0,20);activeBackgroundImages=await usableImages(activeBackgroundImages);$('#background-type').value=activeBackgroundFiles.length?'mixed':'image';$('#image-count').textContent=activeBackgroundImages.length+' saved image(s) selected';activePreviewImageUrls.forEach(URL.revokeObjectURL);activePreviewImageUrls=activeBackgroundImages.map(f=>URL.createObjectURL(f));activePreviewImageIndex=0;let layer=$('#image-preview-layer');if(!layer){layer=document.createElement('img');layer.id='image-preview-layer';layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';$('#canvas').prepend(layer)}layer.src=activePreviewImageUrls[0];updateBackgroundMode();setStatus('Saved images selected for this project.')};
$('#aspect-ratio').addEventListener('change',e=>{$('#canvas').dataset.ratio=e.target.value;$('#aspect-label').textContent=(e.target.value==='portrait'?'9:16':'16:9')+' · Preview'});
$('#source-volume').addEventListener('input',e=>{const v=Number(e.target.value);$('#mute-state').textContent=v+'%'+(v===0?' · Muted':'');const video=$('#uploaded-video');if(video){video.volume=v/100;video.muted=v===0}});
$$('.style-choice').forEach(b=>b.onclick=()=>{$$('.style-choice').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('#canvas').dataset.style=b.dataset.style});
$('#arabic-toggle').onchange=e=>$('.arabic-preview').style.display=e.target.checked?'block':'none';$('#english-toggle').onchange=e=>$('.translation-preview').style.display=e.target.checked?'block':'none';
$('#arabic-size').oninput=e=>{$('.arabic-preview').style.fontSize=e.target.value+'px';$('#arabic-size-out').textContent=e.target.value+' px'};const arabicWeightLabel=weight=>weight<300?weight+' · Extra light':weight<400?weight+' · Light':weight===400?'400 · Regular':weight<600?weight+' · Medium':weight<700?weight+' · Semi-bold':'700 · Bold';$('#arabic-weight').oninput=e=>{const weight=Number(e.target.value);$('.arabic-preview').style.fontWeight=weight;$('#arabic-weight-out').textContent=arabicWeightLabel(weight)};$('#english-size').oninput=e=>{$('.translation-preview').style.fontSize=e.target.value+'px';$('#english-size-out').textContent=e.target.value+' px'};
$('#one-line-toggle').onchange=$('#word-highlight-toggle').onchange=()=>queuePreview();$('#text-color').oninput=e=>{$('.arabic-preview').style.color=e.target.value;$('.translation-preview').style.color=e.target.value};
function applyTextPosition(){const value=Number($('#text-position')?.value||80);const content=$('.canvas-content');if(content)content.style.top=value+'%'}$('#text-position').addEventListener('change',applyTextPosition);applyTextPosition();
let continuousContext=null,continuousSources=[],continuousBuffers=[],continuousGeneration=0,continuousPaused=false,continuousMode='preview',continuousStart=0,continuousDuration=0,continuousTimer=null;
let previewTracks=[],previewIndex=0,previewPlaying=false;
function clock(seconds){const n=Math.max(0,Math.floor(seconds||0));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function stopContinuousPlayback(){previewLoading(null);
 continuousGeneration++;continuousSources.forEach(source=>{try{source.stop()}catch(error){}});continuousSources=[];continuousBuffers=[];continuousPaused=false;previewPlaying=false;clearInterval(continuousTimer);continuousTimer=null;
 if(continuousContext&&continuousContext.state!=='closed')continuousContext.close().catch(()=>{});continuousContext=null;
 if(window.QuranPreviewEngine)QuranPreviewEngine.stop();const video=$('#uploaded-video');if(video)video.pause();
 $('#play-preview').textContent='▶ Preview with recitation';$('#play-recitation').textContent='▶ Play recitation';$('#preview-state').textContent='Preview stopped';
}
function stopCanvasPreview(){stopContinuousPlayback()}
// The bar beside the preview clock while backgrounds and recitation load. null hides it.
function previewLoading(percent){
 const box=$('#preview-loading');if(!box)return;box.hidden=percent===null;if(box.hidden)return;
 const value=Math.round(Math.max(3,Math.min(100,percent)));box.setAttribute('aria-valuenow',value);box.querySelector('i').style.width=value+'%';box.querySelector('small').textContent='Loading '+value+'%';
}
let previewLoadRun=0;
function showPreviewImageAt(index){
 const files=activeBackgroundImages;if(!files.length)return;
 if(activePreviewImageUrls.length!==files.length){activePreviewImageUrls.forEach(url=>URL.revokeObjectURL(url));activePreviewImageUrls=files.map(file=>URL.createObjectURL(file))}
 let image=$('#image-preview-layer');if(!image){image=document.createElement('img');image.id='image-preview-layer';image.alt='Selected background image';image.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';$('#canvas').prepend(image)}
 const next=((index%files.length)+files.length)%files.length;
 if(image.dataset.previewImageIndex!==String(next)){image.src=activePreviewImageUrls[next];image.dataset.previewImageIndex=String(next)}
 image.style.display='block';const video=$('#uploaded-video');if(video)video.style.display='none';activePreviewImageIndex=next;
}
async function startContinuousPlayback(tracks,mode){
 stopContinuousPlayback();const generation=continuousGeneration;continuousMode=mode;
 if(mode==='preview')previewLoading(8);
 const previewSequence=mode==='preview'?getPreviewBackgroundSequence():[];const imageItems=previewSequence.filter(item=>item.kind==='image');
 if(mode==='preview'){
  $('#preview-state').textContent='Preparing preview 1%';
  await QuranPreviewEngine.prepare(previewSequence,percent=>{if(generation===continuousGeneration)previewLoading(8+percent*.22);$('#preview-state').textContent='Preparing preview '+Math.max(1,Math.round(percent*.45))+'% · Preparing backgrounds'});
  if(generation!==continuousGeneration)return;
 }
 continuousContext=new (window.AudioContext||window.webkitAudioContext)();
 await continuousContext.resume();
 const decodedByUrl=new Map(),buffers=[];
 for(let i=0;i<tracks.length;i++){
  const known=decodedByUrl.get(tracks[i].audioUrl);
  const loaded=known||await QuranAudio.load(tracks[i],continuousContext);decodedByUrl.set(tracks[i].audioUrl,loaded);
  if(generation!==continuousGeneration)return;
  const {buffer,url:usedUrl}=loaded;
  const start=Number.isFinite(tracks[i].segmentStartMs)?tracks[i].segmentStartMs/1000:0;
  const end=Number.isFinite(tracks[i].segmentEndMs)?tracks[i].segmentEndMs/1000:buffer.duration;
  if(start<0||end<=start||end>buffer.duration+.25)throw new Error('Invalid verse timing data for verse '+tracks[i].numberInSurah+'.');
  buffers.push({buffer,start,end,duration:end-start,track:tracks[i],url:usedUrl});
  if(mode==='preview')previewLoading(30+(i+1)/tracks.length*68);
  if(mode==='preview')$('#preview-state').textContent='Preparing preview '+Math.max(1,Math.round((imageItems.length+i+1)/Math.max(1,imageItems.length+tracks.length)*100))+'%';
  else audioStatus('Preparing continuous recitation '+Math.round((i+1)/tracks.length*100)+'%…');
 }
 if(generation!==continuousGeneration)return;
 const previewTimings=loadVerseTimingOverrides();
 await window.QuranSplit?.load(reciterSelect.value);if(generation!==continuousGeneration)return;
 for(const item of buffers){const override=previewTimings.find(row=>Number(row.number)===Number(item.track.numberInSurah));if((Number.isFinite(override?.start)&&override.start>=item.duration)||(Number.isFinite(override?.end)&&override.end>item.duration+.05)||(Number.isFinite(override?.start)&&Number.isFinite(override?.end)&&override.end<=override.start))throw new Error('Custom subtitle timing for verse '+item.track.numberInSurah+' is outside its recitation audio length.');}
 const slots=buffers.map(item=>item.duration+QuranLocalRenderer.versePause(item.track));
 continuousBuffers=buffers;continuousDuration=slots.reduce((sum,slot)=>sum+slot,0);
 const video=$('#uploaded-video');if(mode==='preview'&&video)video.play().catch(()=>{});
 continuousStart=continuousContext.currentTime+0.12;let cursor=continuousStart;
 buffers.forEach((item,index)=>{
  const source=QuranLocalRenderer.playVerse(continuousContext,item,continuousContext.destination,cursor);continuousSources.push(source);
  source.onended=()=>{if(generation!==continuousGeneration)return;if(index===buffers.length-1){stopContinuousPlayback();if(mode==='preview'){previewPlaying=false;$('#preview-state').textContent='Preview complete';$('#play-preview').textContent='▶ Preview with recitation'}else{recitationBusy=false;$('#play-recitation').textContent='▶ Play recitation';audioStatus('Recitation finished.')}}};
  cursor+=slots[index];
 });
 if(mode==='preview')previewLoading(null);
 continuousPaused=false;previewPlaying=mode==='preview';if(mode==='preview')$('#play-preview').textContent='Ⅱ Pause preview';else $('#play-recitation').textContent='Ⅱ Pause recitation';
 previewDirector=QuranTransitions.director(previewSequence.map(item=>item.kind));previewEntrance=QuranTransitions.words();previewPart={text:'',piece:0};
 if(mode==='preview'&&previewSequence.length){QuranPreviewEngine.show(0,previewSequence);$('#preview-state').textContent='Preview ready · Playing';}
 let cumulative=[];let sum=0;slots.forEach(slot=>{cumulative.push(sum);sum+=slot});let lastPreviewMediaStep=0;
 clearInterval(continuousTimer);continuousTimer=setInterval(()=>{
  if(generation!==continuousGeneration||!continuousContext)return;
  const elapsed=Math.max(0,continuousContext.currentTime-continuousStart);let index=cumulative.findIndex((v,i)=>elapsed>=v&&elapsed<v+slots[i]);if(index<0)index=buffers.length-1;
  const track=tracks[index],verseIndex=currentVerses.findIndex(v=>v.numberInSurah===track.numberInSurah),override=previewTimings.find(item=>Number(item.number)===Number(track.numberInSurah)),localElapsed=elapsed-cumulative[index],visibleStart=Number.isFinite(override?.start)?override.start:0,visibleEnd=Number.isFinite(override?.end)?override.end:slots[index];if(mode==='preview'&&window.QuranSplit){const item=buffers[index];const ayah=Number(track.numberInSurah);lineState={number:ayah,time:localElapsed,timing:QuranSplit.timing({reciter:reciterSelect.value,surah:Number(surahSelect.value),ayah,arabic:lineArabic(ayah),buffer:item.buffer,start:item.start,duration:item.duration})};queuePreview()}
  if(localElapsed>=visibleStart&&localElapsed<visibleEnd){if(verseIndex>=0)renderVerse(verseIndex);else if(track.numberInSurah===0)showBismillah()}else{$('.arabic-preview').textContent='';$('.translation-preview').textContent=''}
  if(mode==='preview'){$('#preview-state').textContent=ayahLabel(track.numberInSurah);$('#preview-clock').textContent=clock(elapsed)+' / '+clock(continuousDuration);if(previewSequence.length){const at=previewDirector(index+':'+(previewPart.text===$('.arabic-preview').textContent?previewPart.piece:0),index,elapsed);if(at!==lastPreviewMediaStep){lastPreviewMediaStep=at;QuranPreviewEngine.show(at,previewSequence);$('#preview-state').textContent='Playing '+ayahLabel(track.numberInSurah)+' · Background '+(at+1)+' of '+previewSequence.length}const single=previewSequence.length===1&&previewSequence[0].kind==='image'?$('#image-preview-layer'):null;if(single)single.style.transform='scale('+QuranTransitions.zoomAt(elapsed)+')'}queuePreview();}
  else audioStatus('Playing '+ayahLabel(track.numberInSurah)+'…');
 },100);
}
async function toggleContinuous(mode){
 if(continuousContext&&continuousMode===mode){
  if(continuousContext.state==='running'){await continuousContext.suspend();if(mode==='preview')$('#uploaded-video')?.pause();if(mode==='preview'){previewPlaying=false;$('#play-preview').textContent='▶ Resume preview'}else $('#play-recitation').textContent='▶ Resume recitation'}
  else{await continuousContext.resume();if(mode==='preview'){$('#uploaded-video')?.play().catch(()=>{});previewPlaying=true;$('#play-preview').textContent='Ⅱ Pause preview'}else $('#play-recitation').textContent='Ⅱ Pause recitation'}
  return;
 }
 if(mode==='preview'){
  const hasVideo=activeBackgroundFiles.length>0||!!activeBackgroundFile,hasImages=activeBackgroundImages.length>0;if(!hasVideo&&!hasImages)return setStatus('Choose or reuse background media before previewing.',true);
  if(!reciterSelect.value)return setStatus('Choose a reciter before previewing.',true);
 }else if(!reciterSelect.value)return audioStatus('Choose a reciter first.',true);
 const result=await QuranData.studioRecitation(Number(surahSelect.value),reciterSelect.value);assertRecitationMatchesText(result);const range=getVerseSelection();
 inlineBasmalahForPreview=range.start===1&&!result.bismillah&&(QuranData.hasBismillah(Number(surahSelect.value))||currentVerses.some(v=>Number(v.numberInSurah)===0));
 const tracks=result.ayahs.filter(x=>x.numberInSurah>=range.start&&x.numberInSurah<=range.end);if(range.start===1&&result.bismillah)tracks.unshift(result.bismillah);
 if(!tracks.length)throw new Error('No recitation tracks found for this selection.');
 await window.QuranSplit?.load(reciterSelect.value,Number(surahSelect.value));
 await startContinuousPlayback(tracks,mode);
}
async function startCanvasPreview(){
 const run=++previewLoadRun;
 // Pause and resume have nothing to load.
 if(!(continuousContext&&continuousMode==='preview'))previewLoading(3);
 try{activeBackgroundImages=await usableImages(activeBackgroundImages);await toggleContinuous('preview')}catch(error){stopContinuousPlayback();setStatus(error.message,true)}
 finally{if(run===previewLoadRun)previewLoading(null)}
}

let visualPreviewTimer=null,visualPreviewIndex=0,visualPreviewRunning=false,visualPreviewUrls=[];
function stopVisualPreview(message='Preview stopped'){
 if(visualPreviewTimer)clearInterval(visualPreviewTimer);
 visualPreviewTimer=null;visualPreviewRunning=false;
 $('#play-preview').textContent='▶ Preview before rendering';
 $('#preview-state').textContent=message;
 const video=$('#uploaded-video');if(video)video.pause();
}
function getPreviewBackgroundSequence(){
 const type=$('#background-type').value;
 const videos=type==='image'?[]:(activeBackgroundFiles.length?activeBackgroundFiles:(activeBackgroundFile?[activeBackgroundFile]:[]));
 const images=type==='video'?[]:activeBackgroundImages;
 return [...videos.map(file=>({kind:'video',file})),...images.map((file,index)=>({kind:'image',file,index}))];
}
function setPreviewBackground(index,sequence){if(window.QuranPreviewEngine)QuranPreviewEngine.show(index,sequence)}
function startVisualPreview(){return startCanvasPreview()}
$('#play-preview').onclick=()=>startCanvasPreview();

const DEFAULT_PREFERENCES={reciter:'',aspect:'landscape',style:'classic',position:'80',surahBannerPosition:'top',surahBannerFontSize:42,arabicSize:36,arabicWeight:400,englishSize:12,arabic:true,english:true};
function readPreferences(){try{return {...DEFAULT_PREFERENCES,...JSON.parse(localStorage.getItem('quranStudioPreferences')||'{}')}}catch(error){return {...DEFAULT_PREFERENCES}}}
function setPreferenceForm(p){$('#pref-reciter').value=p.reciter;$('#pref-aspect').value=p.aspect;$('#pref-style').value=p.style;$('#pref-position').value=String(p.position);$('#pref-surah-banner-position').value=p.surahBannerPosition||'top';$('#pref-surah-banner-size').value=p.surahBannerFontSize||42;$('#pref-surah-banner-size-out').textContent=$('#pref-surah-banner-size').value;$('#pref-arabic-size').value=p.arabicSize;$('#pref-arabic-weight').value=String(p.arabicWeight);$('#pref-english-size').value=p.englishSize;$('#pref-arabic').checked=p.arabic;$('#pref-english').checked=p.english}
function applyPreferences(p){applyingPreferences=true;$('#text-color').value=p.textColor||'#ffffff';syncBannerControls(p);
 if(p.reciter&&Array.from(reciterSelect.options).some(o=>o.value===p.reciter))reciterSelect.value=p.reciter;
 $('#aspect-ratio').value=p.aspect;$('#aspect-ratio').dispatchEvent(new Event('change'));
 
 const style=$('.style-choice[data-style="'+p.style+'"]');if(style)style.click();
 $('#text-position').value=String(p.position);applyTextPosition();applySurahBannerPosition(p.surahBannerPosition||'top',p.surahBannerFontSize||42);
 $('#arabic-size').value=p.arabicSize;$('#arabic-size').dispatchEvent(new Event('input'));
 $('#arabic-weight').value=p.arabicWeight;$('#arabic-weight').dispatchEvent(new Event('input'));
 $('#english-size').value=p.englishSize;$('#english-size').dispatchEvent(new Event('input'));
 $('#arabic-toggle').checked=p.arabic;$('#arabic-toggle').dispatchEvent(new Event('change'));
 $('#english-toggle').checked=p.english;$('#english-toggle').dispatchEvent(new Event('change'));applyingPreferences=false;
}
function currentPreferences(){return {surahBannerFontSize:Number($('#pref-surah-banner-size').value||42),reciter:reciterSelect.value,aspect:$('#aspect-ratio').value,style:$('.style-choice.selected')?.dataset.style||'classic',position:$('#text-position').value,surahBannerPosition:$('#pref-surah-banner-position').value||'top',surahBannerFontSize:Math.max(18,Math.min(100,Number($('#pref-surah-banner-size').value)||42)),arabicSize:Number($('#arabic-size').value),arabicWeight:Number($('#arabic-weight').value),englishSize:Number($('#english-size').value),arabic:$('#arabic-toggle').checked,english:$('#english-toggle').checked}}
function initPreferences(){const p=readPreferences();setPreferenceForm(p);applyPreferences(p)}
$('#save-preferences').addEventListener('click',()=>{const p={reciter:$('#pref-reciter').value,aspect:$('#pref-aspect').value,style:$('#pref-style').value,position:$('#pref-position').value,surahBannerPosition:$('#pref-surah-banner-position').value||'top',arabicSize:Math.max(24,Math.min(64,Number($('#pref-arabic-size').value)||36)),arabicWeight:Number($('#pref-arabic-weight').value),englishSize:Math.max(10,Math.min(28,Number($('#pref-english-size').value)||12)),arabic:$('#pref-arabic').checked,english:$('#pref-english').checked,surahBannerFontSize:Math.max(18,Math.min(100,Number($('#pref-surah-banner-size').value)||42)),textColor:readPreferences().textColor||'#ffffff'};try{localStorage.setItem('quranStudioPreferences',JSON.stringify(p));setPreferenceForm(p);applyPreferences(p);updateSurahBanner();$('#preferences-status').textContent='Your defaults have been saved on this device.'}catch(error){$('#preferences-status').textContent='Could not save preferences in this browser.'}});
$('#reset-preferences').addEventListener('click',()=>{try{localStorage.removeItem('quranStudioPreferences')}catch(error){}setPreferenceForm(DEFAULT_PREFERENCES);applyPreferences(DEFAULT_PREFERENCES);$('#preferences-status').textContent='App defaults restored and saved.'});

var applyingPreferences=false;
const reciterSelect=$('#reciter'),surahSelect=$('#surah');let currentVerses=[];
// Background pictures are opened as they arrive: a broken one is set aside, a very large one made smaller.
const readyImages=new WeakMap(),LARGEST_SIDE=2560;
async function readyImage(file){
  if(readyImages.has(file))return readyImages.get(file);
  const url=URL.createObjectURL(file);let result=null;
  try{
    const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url});
    const scale=Math.min(1,LARGEST_SIDE/Math.max(image.naturalWidth,image.naturalHeight));
    let sound=scale===1&&image.naturalWidth>0;
    if(sound&&image.decode)sound=await image.decode().then(()=>true,()=>false);
    if(sound)result=file;
    else if(image.naturalWidth){
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
      if(blob)result=new File([blob],file.name,{type:'image/jpeg'});
    }
  }catch(error){result=null}
  URL.revokeObjectURL(url);
  readyImages.set(file,result);if(result)readyImages.set(result,result);
  return result;
}
async function usableImages(files){
  const good=[],bad=[];
  for(const file of files){const ready=await readyImage(file);if(ready)good.push(ready);else bad.push(file)}
  if(bad.length){
    const names=bad.map(f=>f.name).join(', ');
    showProblem((bad.length===1?'This picture cannot be opened and was left out: ':'These pictures cannot be opened and were left out: ')+names+(good.length?'. The others will be used.':'. Choose another picture.'),
      [{label:bad.length===1?'Delete it from saved':'Delete them from saved',run:()=>deleteSavedImages(bad)}]);
  }
  return good;
}
async function deleteSavedImages(files){
  const all=await QuranLocalStore.all();
  for(const item of all)if(item.kind==='background-image'&&files.some(f=>f.name===item.name&&f.size===item.blob?.size))await QuranLocalStore.remove(item.id);
  await refreshFootageLibrary();
}
// A yes-or-no question in the app's own style, instead of the phone's plain popup.
// Resolves true only when the action button is tapped; Back and Escape mean no.
window.QuranAsk=(title,detail='',action='OK')=>new Promise(resolve=>{
  const box=document.createElement('dialog');box.className='sleep-timer-dialog tile-dialog ask-dialog';box.setAttribute('aria-label',title);
  box.innerHTML='<div class="sleep-timer-panel"><div class="sleep-timer-heading"><h3></h3></div><p></p><div class="ask-actions"><button type="button" class="secondary">Cancel</button><button type="button" class="primary"></button></div></div>';
  box.querySelector('h3').textContent=title;
  const text=box.querySelector('p');text.textContent=detail;text.hidden=!detail;
  const [no,yes]=box.querySelectorAll('button');yes.textContent=action;
  no.onclick=()=>box.close();yes.onclick=()=>box.close('yes');
  box.addEventListener('close',()=>{box.remove();resolve(box.returnValue==='yes')});
  document.body.append(box);box.showModal();
});
// What went wrong, in the middle of the screen, with a way to put it right.
function showProblem(message,actions=[]){
  let box=$('#problem-dialog');
  if(!box){
    box=document.createElement('dialog');box.id='problem-dialog';box.className='sleep-timer-dialog tile-dialog';box.setAttribute('aria-label','Something needs attention');
    box.innerHTML='<div class="sleep-timer-panel"><div class="sleep-timer-heading"><h3>Please check this</h3></div><div class="problem-text" role="alert"></div><div class="problem-actions"></div><button type="button" class="secondary">Close</button></div>';
    box.querySelector('button').onclick=()=>box.close();
    document.body.append(box);
  }
  const text=box.querySelector('.problem-text'),row=box.querySelector('.problem-actions');
  if(!box.open){text.replaceChildren();row.replaceChildren()}
  if([...text.children].some(p=>p.textContent===message))return;
  const line=document.createElement('p');line.textContent=message;text.append(line);
  const wanted=[...actions];
  if(/background (media|video|image)/i.test(message))wanted.push({label:'Choose a picture',run:()=>$('#image-files').click()});
  if(/reciter|recitation|audio/i.test(message))wanted.push({label:'Change reciter',run:()=>setTimeout(()=>{$('#reciter').scrollIntoView({block:'center'});$('#reciter').focus()},50)});
  for(const action of wanted){
    if([...row.children].some(b=>b.textContent===action.label))continue;
    const button=document.createElement('button');button.type='button';button.className='primary';button.textContent=action.label;
    button.onclick=()=>{box.close();action.run()};row.append(button);
  }
  if(!box.open)box.showModal();
}
function setStatus(message,error=false){let el=$('#data-status');if(!el){el=document.createElement('p');el.id='data-status';el.className='hint';$('#auto-create').before(el)}el.textContent=message;el.style.color=error?'#e3a18f':'#a9c5a7';if(error&&document.body.dataset.view==='quranvideo')showProblem(message)}
function fillReciters(){const preferred=$('#pref-reciter');preferred.innerHTML='<option value="">Ask me each time</option>'+QuranData.availableReciters.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('');preferred.value=readPreferences().reciter;reciterSelect.innerHTML='<option value="">Choose a reciter</option>'+QuranData.availableReciters.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+(r.arabicName?' · '+r.arabicName:'')+(QuranData.studioNote(r)?' · '+QuranData.studioNote(r):'')+'</option>').join('');
 // Once the published timings are known, say which whole-Surah recordings are ready.
 QuranData.readyReads().then(()=>{const by=new Map(QuranData.availableReciters.map(r=>[r.id,r]));for(const option of reciterSelect.options){const r=by.get(option.value);if(r?.source==='mp3quran-surah')option.textContent=option.textContent.replace(/ · (ready|tap to mark|listen only)$/,'')+' · '+QuranData.studioNote(r)}})}
let surahLoadGeneration=0;
async function loadSurahs(){
 const generation=++surahLoadGeneration;
 const previous=Number(surahSelect.value||studioSession()?.surah||1);
 const status=$('#verse-range-status');
 currentVerses=[];verseTimings=[];inlineBasmalahForPreview=false;renderTimingRows();
 $('.arabic-preview').textContent='';$('.translation-preview').textContent='';
 document.body.dataset.textEdition=QuranData.textEditionForReciter(reciterSelect.value)||'unsupported';queuePreview();
 surahSelect.disabled=true;$('#verse-start').disabled=true;$('#verse-end').disabled=true;
 if(!reciterSelect.value){
  surahSelect.innerHTML='<option value="">Choose a reciter first</option>';
  $('#verse-start').innerHTML='<option value="1">Choose a reciter first</option>';
  $('#verse-end').innerHTML='<option value="0">Choose a reciter first</option>';
  if(status)status.textContent='Choose a reciter to see the Surahs available for that recitation.';
  currentVerses=[];return;
 }
 if(status)status.textContent='Checking Surahs available for this reciter…';
 try{
  const list=await QuranData.surahsForReciter(reciterSelect.value);
  if(generation!==surahLoadGeneration)return;
  if(!list.length){
   surahSelect.innerHTML='<option value="">No Surahs available for this recitation</option>';
   if(status)status.textContent='No verified Surah coverage is available for this reciter. Choose another reciter.';
   currentVerses=[];return;
  }
  surahSelect.innerHTML=list.map(item=>'<option value="'+item.number+'">'+item.number+' · '+esc(item.englishName)+(window.QuranOffline?.has(reciterSelect.value,item.number)?' · downloaded':'')+'</option>').join('');
  const session=studioSession();
  const wanted=session&&Number(session.surah)===previous?Number(session.surah):previous;
  surahSelect.value=String(list.some(item=>Number(item.number)===wanted)?wanted:list[0].number);
  surahSelect.disabled=false;
  const loaded=await loadVerses();
  if(generation!==surahLoadGeneration||!loaded)return;
  if(status)status.textContent=list.length+' Surahs available for '+(QuranData.availableReciters.find(r=>r.id===reciterSelect.value)?.name||'this reciter')+'.';
  setStatus('Quran text and English translation are connected.');
 }catch(e){
  if(generation!==surahLoadGeneration)return;
  surahSelect.innerHTML='<option value="">Could not load available Surahs</option>';
  if(status)status.textContent='Could not check this reciter’s Surah coverage. Check your connection and try again.';
  setStatus('Could not load available Surahs: '+e.message,true);
 }
}
async function loadVerses(){const start=$('#verse-start'),end=$('#verse-end'),status=$('#verse-range-status');currentVerses=[];verseTimings=[];renderTimingRows();$('.arabic-preview').textContent='';$('.translation-preview').textContent='';document.body.dataset.textEdition=QuranData.textEditionForReciter(reciterSelect.value)||'unsupported';queuePreview();start.disabled=true;end.disabled=true;if(status)status.textContent='Loading verses…';try{currentVerses=await QuranData.verses(Number(surahSelect.value),reciterSelect.value);if(!currentVerses.length)throw new Error('No verses returned for this Surah.');const numberedVerses=currentVerses.filter(v=>Number(v.numberInSurah)>0);const opts=numberedVerses.map(v=>'<option value="'+v.numberInSurah+'">Verse '+v.numberInSurah+'</option>').join('');start.innerHTML=opts;end.innerHTML='<option value="0">End of Surah ('+numberedVerses.length+')</option>'+opts;start.value='1';end.value='0';start.disabled=false;end.disabled=false;if(status)status.textContent=numberedVerses.length+' verses available in this riwayah. Choose the starting and ending verse.';const saved=studioSession();if(saved&&saved.surah===Number(surahSelect.value)&&saved.start<=numberedVerses.length){start.value=String(saved.start);end.value=String(saved.end<=numberedVerses.length?saved.end:0)}renderVerse(Math.max(0,currentVerses.findIndex(v=>Number(v.numberInSurah)===Number(start.value))));buildVerseTimings();document.body.dataset.textEdition=QuranData.textEditionForReciter(reciterSelect.value)||'unsupported';return true}catch(e){if(status){const mushafUrl=QuranData.mushafUrlForReciter(reciterSelect.value);if(e.code==='UNSUPPORTED_RIWAYAH_TEXT'&&mushafUrl)status.innerHTML='No verified digital text is available. Hafs will not be substituted. <a href="'+esc(mushafUrl)+'" target="_blank" rel="noopener">Open scanned Khalaf Mushaf (PDF)</a>.';else if(e.code==='UNSUPPORTED_RIWAYAH_TEXT')status.textContent='No verified digital text is available for this riwayah yet. Hafs will not be substituted; use its matching printed Mushaf.';else status.textContent=navigator.onLine===false?e.message:'Could not load the selected riwayah text. Check your connection and retry.';}currentVerses=[];verseTimings=[];renderTimingRows();$('.arabic-preview').textContent='';$('.translation-preview').textContent='';queuePreview();setStatus('Unable to load selected riwayah text: '+e.message,true);return false}}
function assertRecitationMatchesText(recitation){
 if(!currentVerses.length){
  if(!QuranData.textEditionForReciter(reciterSelect.value))throw new Error('This riwayah has no verified digital Arabic text in the app. Hafs will not be substituted, and text-based preview is unavailable until a matching source is added.');
  throw new Error('Wait for the selected Surah text to finish loading.');
 }
 const expected=currentVerses.filter(v=>Number(v.numberInSurah)>0).map(v=>Number(v.numberInSurah));
 const actual=(recitation.ayahs||[]).map(v=>Number(v.numberInSurah));
 if(recitation.partial){
  // Marked by hand: only the chosen ayahs need to be there.
  const range=getVerseSelection(),missing=expected.find(number=>number>=range.start&&number<=range.end&&!actual.includes(number));
  if(missing)throw new Error('Ayah '+missing+' is not marked yet. Tap “Mark ayahs” under the reciter.');
  return;
 }
 if(expected.length!==actual.length||expected.some((number,index)=>number!==actual[index])){
  throw new Error('This recitation audio timing uses a different ayah numbering or incomplete coverage than the selected riwayah text. To avoid pairing the wrong words with the audio, preview and video generation are stopped for this Surah.');
 }
}
function getVerseSelection(){const start=Math.max(1,Number($('#verse-start').value||1)),last=Number($('#verse-end').value||0);const count=currentVerses.filter(v=>Number(v.numberInSurah)>0).length;return {start,end:last===0?count:Math.max(start,Math.min(count,last))}}

let verseTimings=[];
function formatSeconds(value){const n=Math.max(0,Number(value)||0);const mins=Math.floor(n/60);const secs=(n%60).toFixed(1).padStart(4,'0');return String(mins).padStart(2,'0')+':'+secs}
function timingStorageKey(){return 'quran-studio-timings-v2-'+surahSelect.value+'-'+(reciterSelect.value||'unselected')}
function cleanLegacyPlaceholderTimings(){
  const remove=[];
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);if(!key||!key.startsWith('quran-studio-timings-')||key.startsWith('quran-studio-timings-v2-'))continue;
    try{
      const rows=JSON.parse(localStorage.getItem(key)||'[]');
      const hasPlaceholder=Array.isArray(rows)&&rows.some((row,index)=>Number(row.end)-Number(row.start)===5&&Number(row.start)===index*5);
      if(hasPlaceholder)remove.push(key);
    }catch(error){remove.push(key)}
  }
  remove.forEach(key=>localStorage.removeItem(key));
}
function saveVerseTimings(){
  try{localStorage.setItem(timingStorageKey(),JSON.stringify(verseTimings.filter(item=>Number.isFinite(item.start)||Number.isFinite(item.end))))}
  catch(error){console.warn('Could not save timing draft in this browser.',error)}
}
function loadVerseTimingOverrides(){
  try{const rows=JSON.parse(localStorage.getItem(timingStorageKey())||'[]');return Array.isArray(rows)?rows.filter(row=>Number(row.number)>0&&((Number.isFinite(row.start)&&row.start>=0)||(Number.isFinite(row.end)&&row.end>0))):[]}catch(error){return []}
}
function buildVerseTimings(){
  selectedTimingIndex=0;cleanLegacyPlaceholderTimings();const saved=loadVerseTimingOverrides();
  verseTimings=currentVerses.filter(verse=>Number(verse.numberInSurah)>0).map(verse=>{const prior=saved.find(item=>Number(item.number)===Number(verse.numberInSurah));return {number:verse.numberInSurah,start:Number.isFinite(prior?.start)?prior.start:null,end:Number.isFinite(prior?.end)?prior.end:null}});
  renderTimingRows();
}
let selectedTimingIndex=0;
function renderTimingRows(){
  const host=$('#verse-timing-list');if(!host)return;
  host.replaceChildren();
  const timeline=$('#verse-timeline');
  if(timeline){
    timeline.replaceChildren();
    verseTimings.forEach((timing,index)=>{
      const segment=document.createElement('button');
      segment.type='button';
      segment.className='verse-segment'+(index===selectedTimingIndex?' active':'');
      segment.style.flexBasis=Number.isFinite(timing.start)&&Number.isFinite(timing.end)?Math.max(26,(timing.end-timing.start)*22)+'px':'40px';
      segment.textContent=String(timing.number);
      segment.title='Verse '+timing.number+' · '+(Number.isFinite(timing.start)||Number.isFinite(timing.end)?'Custom timing':'Automatic full audio duration');
      segment.setAttribute('aria-label','Select verse '+timing.number);
      segment.setAttribute('aria-pressed',String(index===selectedTimingIndex));
      segment.addEventListener('click',()=>{
        selectedTimingIndex=index;
        renderVerse(index);
        $('#verse-start').value=String(timing.number);$('#verse-end').value=String(timing.number);
        renderTimingRows();
      });
      timeline.append(segment);
    });
  }
  const summary=$('#timing-summary');
  if(summary){
    const edited=verseTimings.filter(t=>Number.isFinite(t.start)||Number.isFinite(t.end)).length;
    summary.textContent=verseTimings.length+' verses · '+edited+' custom timing edits · all other verses use their actual recitation audio duration';
    summary.style.color='';
  }
  verseTimings.forEach((timing,index)=>{
    const verse=currentVerses.find(v=>v.numberInSurah===timing.number);if(!verse)return;
    const row=document.createElement('article');row.className='timing-row'+(index===selectedTimingIndex?' selected':'');
    row.addEventListener('click',event=>{if(event.target.closest('input,button'))return;selectedTimingIndex=index;renderVerse(index);$('#verse-start').value=String(timing.number);$('#verse-end').value=String(timing.number);renderTimingRows()});
    const top=document.createElement('div');top.className='timing-row-top';
    const number=document.createElement('b');number.className='timing-number';number.textContent=String(timing.number).padStart(2,'0');
    const preview=document.createElement('button');preview.type='button';preview.className='secondary timing-preview';preview.textContent='Show verse';preview.addEventListener('click',()=>{selectedTimingIndex=index;renderVerse(index);$('#verse-start').value=String(timing.number);$('#verse-end').value=String(timing.number);renderTimingRows()});
    top.append(number,preview);
    const arabic=document.createElement('div');arabic.className='timing-arabic';arabic.dir='rtl';arabic.textContent=verse.arabic;
    const english=document.createElement('p');english.className='timing-english';english.textContent=verse.english;
    const controls=document.createElement('div');controls.className='timing-inputs';
    [['Start within ayah (sec)','start'],['End within ayah (sec)','end']].forEach(([label,key])=>{
      const wrap=document.createElement('label');wrap.className='timing-field';wrap.append(document.createTextNode(label));
      const input=document.createElement('input');input.type='number';input.min='0';input.step='0.1';input.value=Number.isFinite(timing[key])?timing[key].toFixed(1):'';input.placeholder='Auto';input.setAttribute('aria-label',label+' for verse '+timing.number);
      input.addEventListener('change',()=>{
        const value=Number(input.value);
        if(input.value.trim()===''){timing[key]=null;saveVerseTimings();renderTimingRows();return}
        if(!Number.isFinite(value)||value<0){input.value=Number.isFinite(timing[key])?timing[key].toFixed(1):'';return}
        timing[key]=Math.round(value*10)/10;
        if(Number.isFinite(timing.start)&&Number.isFinite(timing.end)&&timing.end<=timing.start){if(key==='start')timing.end=null;else timing.start=null}
        saveVerseTimings();renderTimingRows();
      });
      wrap.append(input);controls.append(wrap);
    });
    const actions=document.createElement('div');actions.className='timing-actions';
    const reset=document.createElement('button');reset.type='button';reset.className='secondary';reset.textContent='Use full audio';
    reset.addEventListener('click',()=>{timing.start=null;timing.end=null;saveVerseTimings();renderTimingRows()});
    actions.append(reset);
    row.append(top,arabic,english,controls,actions);host.append(row);
  });
}
$('#load-editor-verses').onclick=()=>{if(!currentVerses.length){setStatus('Load Quran verses before editing timings.',true);return}buildVerseTimings()};
$('#reset-timings').onclick=()=>{try{localStorage.removeItem(timingStorageKey())}catch(error){}buildVerseTimings()};

let surahCatalog=[];let activeSurahArabicName='الْفَاتِحَة';
async function loadSurahCatalog(){try{surahCatalog=await QuranData.surahs();updateSurahBanner()}catch(error){console.warn('Surah names could not be loaded.',error)}}
function updateSurahBanner(){const item=surahCatalog.find(s=>Number(s.number)===Number(surahSelect.value));activeSurahArabicName=item?.name||activeSurahArabicName||'الْفَاتِحَة';const label=$('#surah-banner-name');if(label)label.textContent=surahTitle(activeSurahArabicName);const mark=$('#surah-banner-reciter');if(mark)mark.textContent=reciterBannerName()}
// The online Surah list already starts its names with "سورة"; add it only when missing.
function surahTitle(name){return String(name).replace(/[\u064B-\u065F\u0670]/g,'').startsWith('سورة')?name:'سورة '+name}
function reciterBannerName(){const r=QuranData.availableReciters.find(x=>x.id===$('#reciter').value);return r?String(r.arabicName||r.name).replace(/\s*\(.*\)/,''):''}
function applySurahBannerPosition(position,size=42){const banner=$('#surah-banner');if(!banner)return;banner.dataset.position=position==='bottom'?'bottom':'top';banner.style.setProperty('--surah-scale',Math.max(18,Math.min(100,Number(size)||42))/42);banner.style.setProperty('--surah-name-size',Math.max(18,Math.min(100,Number(size)||42))+'px')}
function showBismillah(){$('.arabic-preview').textContent=QuranData.BISMILLAH.arabic;$('.translation-preview').textContent=QuranData.BISMILLAH.english}
function ayahLabel(n){return n?'verse '+n+' of '+currentVerses.filter(v=>Number(v.numberInSurah)>0).length:'Bismillah'}
// An ayah's words as the video shows them.
function lineArabic(number){const verse=currentVerses.find(v=>Number(v.numberInSurah)===number);if(!verse)return '';if(inlineBasmalahForPreview&&number===1){const basmalah=currentVerses.find(v=>Number(v.numberInSurah)===0)||QuranData.BISMILLAH;return basmalah.arabic+' '+verse.arabic}return verse.arabic}
function renderVerse(index){const v=currentVerses[index];if(!v)return;let arabic=v.arabic,english=v.english;if(inlineBasmalahForPreview&&Number(v.numberInSurah)===1){const basmalah=currentVerses.find(item=>Number(item.numberInSurah)===0)||QuranData.BISMILLAH;arabic=(basmalah.arabic||'')+' '+arabic;english=(basmalah.english||'')+' '+english}$('.arabic-preview').textContent=arabic;$('.translation-preview').textContent=english;updateSurahBanner()}
function studioSession(){try{return JSON.parse(localStorage.getItem('quranStudioSession')||'null')}catch(error){return null}}
['#surah','#verse-start','#verse-end'].forEach(id=>$(id).addEventListener('change',()=>setTimeout(()=>{try{localStorage.setItem('quranStudioSession',JSON.stringify({surah:Number(surahSelect.value),start:Number($('#verse-start').value)||1,end:id==='#surah'?0:Number($('#verse-end').value)||0,at:Date.now()}))}catch(error){}},0)));
surahSelect.addEventListener('change',()=>{updateSurahBanner();loadVerses()});function updateVersePreview(){const range=getVerseSelection();const index=currentVerses.findIndex(v=>v.numberInSurah===range.start);renderVerse(Math.max(0,index))}['#verse-start','#verse-end'].forEach(id=>$(id).addEventListener('change',()=>stopContinuousPlayback()));
$('#verse-start').addEventListener('change',()=>{if(Number($('#verse-end').value)!==0&&Number($('#verse-end').value)<Number($('#verse-start').value))$('#verse-end').value=$('#verse-start').value;updateVersePreview()});$('#verse-end').addEventListener('change',updateVersePreview);
let recitationTracks=[],recitationIndex=0,recitationBusy=false;
let inlineBasmalahForPreview=false;
function audioStatus(message,error=false){const el=$('#audio-status');if(el){el.textContent=message;el.style.color=error?'#e3a18f':'#a9c5a7'}}
function stopRecitation(){stopContinuousPlayback();previewTracks=[];recitationTracks=[];recitationIndex=0;recitationBusy=false;audioStatus('Playback stopped.')}
async function playRecitation(){try{await toggleContinuous('recitation');recitationBusy=!!continuousContext&&continuousContext.state==='running'}catch(error){stopContinuousPlayback();recitationBusy=false;audioStatus(error.message||'Could not load recitation audio.',true)}}
$('#play-recitation').onclick=playRecitation;
$('#stop-recitation').onclick=stopRecitation;
surahSelect.addEventListener('change',()=>{stopRecitation();previewTracks=[];previewIndex=0});
reciterSelect.addEventListener('change',()=>{updateSurahBanner();stopRecitation();previewTracks=[];previewIndex=0;loadSurahs()});

function updateReciterList(){const list=$('.reciter-list');const query=($('#reciter-search')?.value||'').trim().toLowerCase();const matches=QuranData.availableReciters.filter(r=>(r.name+' '+(r.arabicName||'')).toLowerCase().includes(query));list.innerHTML=matches.map(r=>'<div><span>'+esc(r.name)+(r.arabicName?'<small>'+esc(r.arabicName)+'</small>':'')+'</span><button class="secondary" data-reciter="'+esc(r.id)+'">Select</button></div>').join('')||'<p class="hint">No matching reciter found.</p>';list.querySelectorAll('button').forEach(b=>b.onclick=()=>{reciterSelect.value=b.dataset.reciter;reciterSelect.dispatchEvent(new Event('change'));show('quranvideo')})}$('#reciter-search')?.addEventListener('input',updateReciterList);


fillReciters();updateReciterList();
(async()=>{await QuranData.loadReciters();const chosen=reciterSelect.value;fillReciters();initPreferences();if(chosen&&Array.from(reciterSelect.options).some(o=>o.value===chosen))reciterSelect.value=chosen;loadSurahCatalog();updateReciterList();updateSurahBanner();await loadSurahs()})();

function ensureExportPanel(){
 let panel=$('#export-panel');if(panel)return panel;
 panel=document.createElement('section');panel.id='export-panel';panel.className='export-panel';panel.setAttribute('aria-live','polite');
 panel.innerHTML='<div class="export-progress-head"><b id="export-stage">Preparing your video…</b><strong id="export-percent">0%</strong></div><progress id="export-progress" max="100" value="0"></progress><p id="export-detail">Your video will appear here when rendering is complete.</p><div id="download-progress-wrap" style="display:none"><div class="export-progress-head"><b id="download-stage">Preparing download…</b><strong id="download-percent">0%</strong></div><progress id="download-progress" max="100" value="0"></progress></div>';
 $('#auto-create').insertAdjacentElement('afterend',panel);return panel;
}
function updateExportProgress(stage,percent,detail){ensureExportPanel();$('#export-stage').textContent=stage;$('#export-percent').textContent=Math.round(percent)+'%';$('#export-progress').value=Math.max(0,Math.min(100,percent));$('#export-detail').textContent=detail||''}
// One percentage for the button, the status line and the progress card.
function renderProgress(percent,stage,detail){
 const value=Math.round(percent);
 updateExportProgress(stage,value,detail);setStatus(stage+'… '+value+'%');$('#auto-create').textContent='Making your video… '+value+'%';
}
async function startAutomaticRender(){
 activeBackgroundImages=await usableImages(activeBackgroundImages);
 const backgroundType=$('#background-type').value;if((backgroundType==='video'||backgroundType==='mixed')&&!activeBackgroundFiles.length&&!activeBackgroundFile)throw new Error('Choose or reuse at least one background video.');if((backgroundType==='image'||backgroundType==='mixed')&&!activeBackgroundImages.length)throw new Error('Choose or reuse at least one background image.');
 if(!reciterSelect.value)throw new Error('Choose a reciter first.');
 if(!currentVerses.length)throw new Error(QuranData.textEditionForReciter(reciterSelect.value)?'Wait for the selected Surah text to finish loading.':'This riwayah has no verified digital Arabic text in the app. Quran Studio will not substitute Hafs or generate a mismatched video; use its matching printed Mushaf until a text source is verified.');
 ensureExportPanel();stopContinuousPlayback();stopVisualPreview('Preparing render…');renderProgress(2,'Loading recitation','Loading the selected ayah audio.');
 const recitation=await QuranData.studioRecitation(Number(surahSelect.value),reciterSelect.value);
 assertRecitationMatchesText(recitation);
 const range=getVerseSelection();const selectedVerses=currentVerses.filter(v=>v.numberInSurah>=range.start&&v.numberInSurah<=range.end);const selectedAudio=recitation.ayahs.filter(v=>v.numberInSurah>=range.start&&v.numberInSurah<=range.end);
 if(!selectedAudio.length)throw new Error('No recitation audio found for this selection.');
 const verses=selectedVerses.map(v=>({number:v.numberInSurah,arabic:v.arabic,english:v.english}));
 if(range.start===1&&recitation.bismillah){selectedAudio.unshift(recitation.bismillah);const basmalah=currentVerses.find(v=>Number(v.numberInSurah)===0)||QuranData.BISMILLAH;verses.unshift({number:0,arabic:basmalah.arabic,english:basmalah.english})}
 else if(range.start===1&&(QuranData.hasBismillah(Number(surahSelect.value))||currentVerses.some(v=>Number(v.numberInSurah)===0))&&verses.length){const basmalah=currentVerses.find(v=>Number(v.numberInSurah)===0)||QuranData.BISMILLAH;verses[0].arabic=basmalah.arabic+' '+verses[0].arabic;verses[0].english=basmalah.english+' '+verses[0].english}
 if(tajweedOn()){renderProgress(4,'Loading colour Tajweed','Keep the app open.');for(const verse of verses)for(const [s,a] of tajweedVersesFor(verse.arabic))await QuranMushaf.loadTajweed(s,a)}
 const timings=loadVerseTimingOverrides();
 renderProgress(5,'Loading recitation','Keep the app open.');
 const result=await QuranLocalRenderer.render({
  videoFile:backgroundType==='image'?null:activeBackgroundFile,videoFiles:backgroundType==='image'?[]:activeBackgroundFiles,backgroundImages:backgroundType==='video'?[]:activeBackgroundImages,audioTracks:selectedAudio,verses,
  options:{...overlayOptions(),timings},
  onLoad:(done,total)=>renderProgress(5+done/total*25,'Loading recitation','Verse audio '+(done+1)+' of '+total+'. Keep the app open.'),
  onProgress:p=>renderProgress(30+p*.69,'Making your video','Recording the video with its subtitles. Keep the app open.')
 });
 stopVisualPreview('Rendering complete. Your video is ready to download.');
 updateExportProgress('Rendering complete',100,'Your video is ready. Download it below.');setStatus('Your video is ready.');
 const id='export-'+Date.now();
 await QuranLocalStore.put({id,kind:'export',name:'Quran video '+new Date().toISOString().replace(/[:.]/g,'-')+'.'+result.filename.split('.').pop(),type:result.mimeType,updatedAt:Date.now(),blob:result.blob,duration:result.duration});await refreshFootageLibrary();
 let link=$('#render-download');if(!link){link=document.createElement('a');link.id='render-download';link.className='render-download';$('#auto-create').after(link)}
 if(window.lastQuranExportUrl)URL.revokeObjectURL(window.lastQuranExportUrl);
 window.lastQuranExportUrl=URL.createObjectURL(result.blob);
 link.href=window.lastQuranExportUrl;link.download=result.filename;link.textContent='⬇ Download video ('+Math.round(result.blob.size/1048576)+' MB)';link.style.display='inline-flex';link.style.cursor='pointer';link.setAttribute('role','button');link.setAttribute('aria-label','Download generated Quran video');
 link.onclick=async event=>{event.preventDefault();try{const wrap=$('#download-progress-wrap');wrap.style.display='block';const progress=$('#download-progress'),percent=$('#download-percent'),stage=$('#download-stage');const update=(p,label)=>{progress.value=Math.max(0,Math.min(100,p));percent.textContent=Math.round(p)+'%';stage.textContent=label};update(1,'Preparing video file…');if(window.Capacitor?.isNativePlatform?.()){await saveToAndroidDownloads(result.blob,result.filename,p=>update(p,'Saving to phone Downloads…'));update(100,'Verified in Downloads');setStatus('Video verified in Downloads/Quran Studio.')}else{update(40,'Starting browser download…');const url=window.lastQuranExportUrl||URL.createObjectURL(result.blob);const saver=document.createElement('a');saver.href=url;saver.download=result.filename;saver.rel='noopener';document.body.appendChild(saver);saver.click();saver.remove();update(100,'Download requested');setStatus('Download requested. Check your Downloads folder.')}}catch(error){$('#download-stage').textContent='Download failed';setStatus('Download failed: '+(error.message||error),true)}}
 setStatus('Your video is ready. Tap Download video to save it to your device. Format: '+result.filename.split('.').pop().toUpperCase()+'.');
}
$('#auto-create').onclick=async()=>{const b=$('#auto-create');b.disabled=true;b.textContent='Preparing render…';try{await startAutomaticRender()}catch(e){if($('#export-panel'))updateExportProgress('Video not made',0,e.message);setStatus(e.message,true)}finally{b.disabled=false;b.textContent='✦ Generate video automatically'}};
$('#export-top').onclick=()=>$('#auto-create').click();

// Everything that affects how text looks, shared by the preview and the export.
function overlayOptions(){const p=readPreferences(),textEdition=QuranData.textEditionForReciter(reciterSelect.value)||'hafs';return {textEdition,arabicFontFamily:'\"Quran '+textEdition+'\", Amiri, serif',subtitleStyle:$('#canvas').dataset.style||'classic',showArabic:$('#arabic-toggle').checked,showEnglish:$('#english-toggle').checked,arabicFontSize:Number($('#arabic-size').value||36),arabicFontWeight:Number($('#arabic-weight').value||400),englishFontSize:Number($('#english-size').value||12),textColor:$('#text-color').value||'#FFFFFF',aspectRatio:$('#aspect-ratio').value,textPosition:Number($('#text-position').value||72),surahTitle:surahTitle(activeSurahArabicName),reciterName:reciterBannerName(),surahBannerPosition:p.surahBannerPosition||'top',surahBannerFontSize:Number(p.surahBannerFontSize||42),sourceVolume:Number($('#source-volume').value||0)/100,oneLine:$('#one-line-toggle')?.checked!==false,highlightWord:!!$('#word-highlight-toggle')?.checked,reciterId:reciterSelect.value,surahNumber:Number(surahSelect.value),tajweed:tajweedOn()?tajweedVersesFor:null}}
// Colour Tajweed is the code maker's, and exists for the Hafs lettering only.
const tajweedOn=()=>!!$('#tajweed-toggle')?.checked&&document.body.classList.contains('is-owner')&&(QuranData.textEditionForReciter(reciterSelect.value)||'')==='hafs';
// Which verses make up a piece of Arabic on screen: one verse, the Bismillah, or the two together.
function tajweedVersesFor(arabic){
 const surah=Number(surahSelect.value),text=String(arabic||''),basmalah=currentVerses.find(v=>Number(v.numberInSurah)===0)||QuranData.BISMILLAH;
 const exact=currentVerses.find(v=>v.arabic===text);
 if(exact&&Number(exact.numberInSurah)>0)return [[surah,Number(exact.numberInSurah)]];
 // The Bismillah is the first verse of Al-Fatihah without its verse number.
 if(text===basmalah.arabic)return [[1,1,true]];
 const first=currentVerses.find(v=>Number(v.numberInSurah)===1);
 return first&&text===basmalah.arabic+' '+first.arabic?[[1,1,true],[surah,1]]:[];
}
let previewDirector=null,previewEntrance=null,previewPart={text:'',piece:0};
function drawPreview(){const canvas=$('#overlay-preview'),options=overlayOptions(),portrait=options.aspectRatio==='portrait';canvas.width=portrait?720:1280;canvas.height=portrait?1280:720;const playing=previewPlaying||continuousContext;
 if(playing&&previewEntrance)options.appear=piece=>{previewPart={text:$('.arabic-preview').textContent,piece};return previewEntrance.at(previewPart.text+':'+piece,performance.now()/1000,canvas.height)};
 window.QuranLocalRenderer.drawText(canvas.getContext('2d'),canvas,{arabic:$('.arabic-preview').textContent,english:$('.translation-preview').textContent,...(playing?lineState:{})},options);
 if(playing&&previewEntrance?.busy)queuePreview()}
let lineState={};
let previewQueued=false;
function queuePreview(){if(previewQueued)return;previewQueued=true;requestAnimationFrame(()=>{previewQueued=false;drawPreview()})}
// Keep the preview on screen while editing text settings or defaults.
function placePreview(){const canvas=$('#canvas'),view=['#editor-view','#settings-view'].map($).find(v=>!v.classList.contains('hidden'));if(view){if(canvas.parentElement!==view)view.querySelector('.intro').after(canvas)}else{const transport=$('.preview-panel .transport');if(canvas.nextElementSibling!==transport)transport.before(canvas)}}
['input','change','click'].forEach(type=>document.addEventListener(type,()=>setTimeout(()=>{placePreview();queuePreview()},0)));
// Defaults apply as soon as they are changed.
$('#settings-view').addEventListener('change',()=>$('#save-preferences').click());
new MutationObserver(queuePreview).observe($('#canvas'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-style','data-ratio','data-position','style']});
document.fonts?.addEventListener?.('loadingdone',queuePreview);
['400 40px "Amiri"','500 24px "DM Sans"','400 42px "Amoshref Thulth"'].forEach(font=>document.fonts?.load(font,'سورة A').then(queuePreview).catch(()=>{}));
queuePreview();

// Every change is saved as it is made, shown on screen, and restored next time.
function syncBannerControls(p){$('#banner-size').value=p.surahBannerFontSize||42;$('#banner-size-out').textContent=$('#banner-size').value;$('#banner-position').value=p.surahBannerPosition||'top'}
let toastTimer;
function showSaved(message){let toast=$('#saved-toast');if(!toast){toast=document.createElement('div');toast.id='saved-toast';toast.setAttribute('role','status');document.body.append(toast)}toast.textContent=message;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),2200)}
function remember(changes,message){if(applyingPreferences)return;const p={...readPreferences(),...changes};try{localStorage.setItem('quranStudioPreferences',JSON.stringify(p))}catch(error){showSaved('This browser could not save your settings.');return}setPreferenceForm(p);syncBannerControls(p);applySurahBannerPosition(p.surahBannerPosition,p.surahBannerFontSize);queuePreview();showSaved('\u2713 '+message+' \u00b7 saved')}
const on=(selector,type,handler)=>$$(selector).forEach(el=>el.addEventListener(type,()=>handler(el)));
on('#reciter','change',el=>{if(el.value)remember({reciter:el.value},'Reciter')});
on('#banner-size','input',el=>remember({surahBannerFontSize:Number(el.value)},'Name size '+el.value));
on('#pref-surah-banner-size','input',el=>remember({surahBannerFontSize:Number(el.value)},'Name size '+el.value));
on('#banner-position','change',el=>remember({surahBannerPosition:el.value},'Names at the '+el.value));
on('#arabic-size','input',el=>remember({arabicSize:Number(el.value)},'Arabic size '+el.value));
on('#arabic-weight','input',el=>remember({arabicWeight:Number(el.value)},'Arabic weight '+el.value));
on('#english-size','input',el=>remember({englishSize:Number(el.value)},'English size '+el.value));
on('#text-position','change',el=>remember({position:el.value},'Text position '+el.options[el.selectedIndex].text));
on('#text-color','input',el=>remember({textColor:el.value},'Text colour'));
on('#aspect-ratio','change',el=>remember({aspect:el.value},el.value==='portrait'?'Portrait 9:16':'Landscape 16:9'));
on('.style-choice','click',el=>remember({style:el.dataset.style},el.textContent.trim()+' style'));
on('#arabic-toggle','change',el=>remember({arabic:el.checked},'Arabic text '+(el.checked?'on':'off')));
on('#english-toggle','change',el=>remember({english:el.checked},'English translation '+(el.checked?'on':'off')));
$('#settings-view').addEventListener('change',e=>showSaved('\u2713 '+(e.target.closest('label')?.textContent.trim()||document.querySelector('label[for="'+e.target.id+'"]')?.firstChild?.textContent.trim()||'Default')+' \u00b7 saved'));
initPreferences();

// A file deleted in My media must also leave the video being set up.
document.addEventListener('quranmediadeleted',event=>{
 const gone=file=>!!file&&event.detail.some(d=>d.name===file.name&&d.size===file.size);
 if(![activeBackgroundFile,...activeBackgroundFiles,...activeBackgroundImages].some(gone))return;
 stopContinuousPlayback();
 activeBackgroundFiles=activeBackgroundFiles.filter(f=>!gone(f));activeBackgroundImages=activeBackgroundImages.filter(f=>!gone(f));
 if(gone(activeBackgroundFile)){
  activeBackgroundFile=null;activeBackgroundId=null;$('#uploaded-video')?.remove();
  if(activeBackgroundUrl)URL.revokeObjectURL(activeBackgroundUrl);activeBackgroundUrl=null;
  if(activeBackgroundFiles.length)attachBackground(activeBackgroundFiles[0]);
 }
 activePreviewImageUrls.forEach(url=>URL.revokeObjectURL(url));activePreviewImageUrls=activeBackgroundImages.map(file=>URL.createObjectURL(file));activePreviewImageIndex=0;
 const layer=$('#image-preview-layer');if(layer){if(activePreviewImageUrls.length)layer.src=activePreviewImageUrls[0];else layer.remove()}
 $('#video-file').value='';$('#image-files').value='';$('#selected-video-list').replaceChildren();
 $('#file-name').textContent=activeBackgroundFiles.length?activeBackgroundFiles.length+' video(s) selected':'';
 $('#image-count').textContent=activeBackgroundImages.length?activeBackgroundImages.length+' image(s) selected':'No background images selected';
 updateBackgroundMode();
});

$('#tajweed-toggle')?.addEventListener('change',()=>queuePreview());
document.addEventListener('quran:tajweed-ready',()=>queuePreview());
