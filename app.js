const $=s=>document.querySelector(s);const $$=s=>document.querySelectorAll(s);
function show(view){['studio','projects','reciters'].forEach(v=>$('#'+v+'-view').classList.toggle('hidden',v!==view));$('#editor-view').classList.add('hidden');$('#page-title').textContent=view==='studio'?'Create a video':view==='projects'?'My projects':'Reciter library';$$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.view===view))}
$$('.nav').forEach(n=>n.addEventListener('click',()=>show(n.dataset.view)));
$('#open-editor').onclick=()=>{$('#studio-view').classList.add('hidden');$('#editor-view').classList.remove('hidden');$('#page-title').textContent='Advanced editor'};
$('#back-studio').onclick=()=>show('studio');$('#new-project').onclick=()=>show('studio');
const fileInput=$('#video-file');
let activeBackgroundFile=null,activeBackgroundId=null,activeBackgroundUrl=null;
function attachBackground(file,id=null){activeBackgroundFile=file;activeBackgroundId=id;$('#file-name').textContent=file.name;const url=URL.createObjectURL(file);if(activeBackgroundUrl)URL.revokeObjectURL(activeBackgroundUrl);activeBackgroundUrl=url;let video=$('#uploaded-video');if(!video){video=document.createElement('video');video.id='uploaded-video';video.muted=true;video.loop=true;video.playsInline=true;video.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';$('#canvas').prepend(video)}video.src=url;video.play().catch(()=>{});$('.canvas-empty').style.display='none'}
async function refreshFootageLibrary(){
 const host=$('#footage-list');if(!host)return;
 const items=(await QuranLocalStore.all()).filter(x=>x.kind==='footage'&&x.blob).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 host.replaceChildren();
 if(!items.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='No saved footage yet. Upload a video once and reuse it anytime.';host.append(empty);return}
 items.forEach(item=>{
  const row=document.createElement('div');row.className='footage-item';
  const info=document.createElement('div');info.className='footage-info';
  const name=document.createElement('b');name.textContent=item.name;
  const size=document.createElement('small');size.textContent=item.blob.size?Math.max(1,Math.round(item.blob.size/1048576))+' MB · Saved on this device':'Saved locally';
  info.append(name,size);
  const actions=document.createElement('div');actions.className='footage-actions';
  const use=document.createElement('button');use.type='button';use.className='secondary';use.textContent='Use';use.onclick=()=>{const f=new File([item.blob],item.name,{type:item.type||item.blob.type||'video/mp4'});attachBackground(f,item.id);setStatus('Reusing saved footage. No new upload needed.')};
  const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Delete';remove.onclick=async()=>{if(!confirm('Delete '+item.name+' from this device?'))return;await QuranLocalStore.remove(item.id);if(activeBackgroundId===item.id){activeBackgroundFile=null;activeBackgroundId=null;$('#file-name').textContent='No video selected';const v=$('#uploaded-video');if(v)v.removeAttribute('src')}await refreshFootageLibrary()};
  actions.append(use,remove);row.append(info,actions);host.append(row);
 });
}
fileInput.addEventListener('change',async()=>{const f=fileInput.files[0];if(!f)return;attachBackground(f);try{const record={id:'footage-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),kind:'footage',name:f.name,type:f.type,updatedAt:Date.now(),blob:f};await QuranLocalStore.put(record);activeBackgroundId=record.id;await refreshFootageLibrary();setStatus('Footage saved to your device library. You can reuse it for future videos.')}catch(e){setStatus('Preview loaded, but this device could not save the footage. Keep the original file safe.',true)}});
(async()=>{try{let items=(await QuranLocalStore.all()).filter(x=>x.kind==='footage'&&x.blob).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));if(!items.length){const legacy=await QuranLocalStore.get('active-background');if(legacy?.blob){const migrated={id:'footage-migrated-'+Date.now(),kind:'footage',name:legacy.name,type:legacy.type,updatedAt:legacy.updatedAt||Date.now(),blob:legacy.blob};await QuranLocalStore.put(migrated);await QuranLocalStore.remove('active-background');items=[migrated]}}if(items.length){const saved=items[0];attachBackground(new File([saved.blob],saved.name,{type:saved.type||'video/mp4'}),saved.id)}await refreshFootageLibrary()}catch(e){console.warn('Could not restore local footage library',e)}})();
$('#aspect-ratio').addEventListener('change',e=>{$('#canvas').dataset.ratio=e.target.value;$('#aspect-label').textContent=(e.target.value==='portrait'?'9:16':'16:9')+' · Preview'});
$('#source-volume').addEventListener('input',e=>{const v=Number(e.target.value);$('#mute-state').textContent=v+'%'+(v===0?' · Muted':'');const video=$('#uploaded-video');if(video)video.volume=v/100});
$$('.style-choice').forEach(b=>b.onclick=()=>{$$('.style-choice').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('#canvas').dataset.style=b.dataset.style});
$('#arabic-toggle').onchange=e=>$('.arabic-preview').style.display=e.target.checked?'block':'none';$('#english-toggle').onchange=e=>$('.translation-preview').style.display=e.target.checked?'block':'none';
$('#arabic-size').oninput=e=>{$('.arabic-preview').style.fontSize=e.target.value+'px';$('#arabic-size-out').textContent=e.target.value+' px'};$('#english-size').oninput=e=>{$('.translation-preview').style.fontSize=e.target.value+'px';$('#english-size-out').textContent=e.target.value+' px'};
$('#text-color').oninput=e=>{$('.arabic-preview').style.color=e.target.value;$('.translation-preview').style.color=e.target.value};
$('#subtitle-position').onchange=e=>{$('.canvas-content').style.alignSelf=e.target.value==='Upper centre'?'flex-start':e.target.value==='Lower centre'?'flex-end':'center'};
const previewAudio=new Audio();let previewTracks=[],previewIndex=0,previewPlaying=false;
function clock(seconds){const n=Math.max(0,Math.floor(seconds||0));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function stopCanvasPreview(){previewAudio.pause();previewAudio.removeAttribute('src');previewAudio.load();previewPlaying=false;const video=$('#uploaded-video');if(video)video.pause();$('#play-preview').textContent='▶ Preview with recitation';$('#preview-state').textContent='Preview stopped'}
async function startCanvasPreview(){
 const video=$('#uploaded-video');if(!video)return setStatus('Upload background footage before previewing.',true);
 if(!reciterSelect.value)return setStatus('Choose a reciter before previewing.',true);
 if(previewPlaying){previewAudio.pause();video.pause();previewPlaying=false;$('#play-preview').textContent='▶ Resume preview';$('#preview-state').textContent='Preview paused';return}
 if(previewTracks.length&&previewAudio.src&&previewAudio.paused&&previewIndex<previewTracks.length){previewPlaying=true;video.play().catch(()=>{});previewAudio.play().then(()=>{$('#play-preview').textContent='Ⅱ Pause preview';$('#preview-state').textContent='Resumed'}).catch(error=>{stopCanvasPreview();setStatus('Recitation playback failed: '+error.message,true)});return}
 try{
  if(!previewTracks.length){$('#preview-state').textContent='Loading recitation…';const result=await QuranData.recitation(Number(surahSelect.value),reciterSelect.value);const selected=$('#verse-range').value;previewTracks=result.ayahs.filter(x=>selected==='all'||x.numberInSurah===Number(selected));previewIndex=0}
  if(!previewTracks.length)throw new Error('No recitation tracks found for this selection.');
  previewPlaying=true;video.play().catch(()=>{});playPreviewTrack();
 }catch(error){previewPlaying=false;$('#preview-state').textContent=error.message;setStatus(error.message,true)}
}
function playPreviewTrack(){
 const track=previewTracks[previewIndex];if(!track){stopCanvasPreview();$('#preview-state').textContent='Preview complete';return}
 const verseIndex=currentVerses.findIndex(v=>v.numberInSurah===track.numberInSurah);if(verseIndex>=0)renderVerse(verseIndex);
 $('#preview-state').textContent='Verse '+track.numberInSurah+' / '+currentVerses.length;
 previewAudio.src=track.audioUrl;previewAudio.play().then(()=>{$('#play-preview').textContent='Ⅱ Pause preview'}).catch(error=>{stopCanvasPreview();setStatus('Recitation playback failed: '+error.message,true)});
}
previewAudio.addEventListener('ended',()=>{previewIndex++;playPreviewTrack()});
previewAudio.addEventListener('timeupdate',()=>{$('#preview-clock').innerHTML=clock(previewAudio.currentTime)+' <i> / </i> '+(Number.isFinite(previewAudio.duration)?clock(previewAudio.duration):'--:--')});
$('#play-preview').onclick=startCanvasPreview;

const reciterSelect=$('#reciter'),surahSelect=$('#surah');let currentVerses=[];
function setStatus(message,error=false){let el=$('#data-status');if(!el){el=document.createElement('p');el.id='data-status';el.className='hint';$('#auto-create').before(el)}el.textContent=message;el.style.color=error?'#e3a18f':'#a9c5a7'}
function fillReciters(){reciterSelect.innerHTML='<option value="">Choose a reciter</option>'+QuranData.audioEditions.map(r=>'<option value="'+r.id+'">'+r.name+'</option>').join('')}
async function loadSurahs(){try{const list=await QuranData.surahs();surahSelect.innerHTML=list.map(s=>'<option value="'+s.number+'">'+s.number+' · '+s.englishName+'</option>').join('');await loadVerses();setStatus('Quran text and English translation are connected.')}catch(e){setStatus('Could not load Quran data. Check your connection and try again.',true)}}
async function loadVerses(){try{currentVerses=await QuranData.verses(Number(surahSelect.value));const select=$('#verse-range');select.innerHTML='<option value="all">All verses ('+currentVerses.length+')</option>'+currentVerses.map(v=>'<option value="'+v.numberInSurah+'">Verse '+v.numberInSurah+'</option>').join('');renderVerse(0);buildVerseTimings()}catch(e){setStatus('Unable to load this Surah right now.',true)}}

let verseTimings=[];
function formatSeconds(value){const n=Math.max(0,Number(value)||0);const mins=Math.floor(n/60);const secs=(n%60).toFixed(1).padStart(4,'0');return String(mins).padStart(2,'0')+':'+secs}
function timingStorageKey(){return 'quran-studio-timings-'+surahSelect.value}
function saveVerseTimings(){try{localStorage.setItem(timingStorageKey(),JSON.stringify(verseTimings))}catch(error){console.warn('Could not save timing draft in this browser.',error)}}
function buildVerseTimings(){
  selectedTimingIndex=0;
  let saved=[];try{saved=JSON.parse(localStorage.getItem(timingStorageKey())||'[]')}catch(error){saved=[]}
  verseTimings=currentVerses.map((verse,index)=>{const prior=saved.find(item=>item.number===verse.numberInSurah);return prior&&Number.isFinite(prior.start)&&Number.isFinite(prior.end)&&prior.start>=0&&prior.end>prior.start?{number:verse.numberInSurah,start:prior.start,end:prior.end}:{number:verse.numberInSurah,start:index*5,end:(index+1)*5}});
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
      segment.style.flexBasis=Math.max(26,(timing.end-timing.start)*22)+'px';
      segment.textContent=String(timing.number);
      segment.title='Verse '+timing.number+' · '+formatSeconds(timing.start)+'–'+formatSeconds(timing.end);
      segment.setAttribute('aria-label','Select verse '+timing.number);
      segment.setAttribute('aria-pressed',String(index===selectedTimingIndex));
      segment.addEventListener('click',()=>{
        selectedTimingIndex=index;
        renderVerse(index);
        $('#verse-range').value=String(timing.number);
        renderTimingRows();
      });
      timeline.append(segment);
    });
  }
  const summary=$('#timing-summary');
  if(summary){
    const last=verseTimings[verseTimings.length-1];
    const total=last?last.end:0;
    const valid=verseTimings.every((t,i)=>t.end>t.start&&(!i||t.start>=verseTimings[i-1].end));
    summary.textContent=verseTimings.length+' verses · '+(verseTimings.length?formatSeconds(verseTimings[0].start)+' to '+formatSeconds(total)+' · '+formatSeconds(total)+' total':'No verses loaded')+' · '+(valid?'No overlaps':'Timing overlap detected')+' · Draft timing only';
    summary.style.color=valid?'':'#e3a18f';
  }
  verseTimings.forEach((timing,index)=>{
    const verse=currentVerses.find(v=>v.numberInSurah===timing.number);if(!verse)return;
    const row=document.createElement('article');row.className='timing-row'+(index===selectedTimingIndex?' selected':'');
    row.addEventListener('click',event=>{if(event.target.closest('input,button'))return;selectedTimingIndex=index;renderVerse(index);$('#verse-range').value=String(timing.number);renderTimingRows()});
    const top=document.createElement('div');top.className='timing-row-top';
    const number=document.createElement('b');number.className='timing-number';number.textContent=String(timing.number).padStart(2,'0');
    const preview=document.createElement('button');preview.type='button';preview.className='secondary timing-preview';preview.textContent='Show verse';preview.addEventListener('click',()=>{selectedTimingIndex=index;renderVerse(index);$('#verse-range').value=String(timing.number);renderTimingRows()});
    top.append(number,preview);
    const arabic=document.createElement('div');arabic.className='timing-arabic';arabic.dir='rtl';arabic.textContent=verse.arabic;
    const english=document.createElement('p');english.className='timing-english';english.textContent=verse.english;
    const controls=document.createElement('div');controls.className='timing-inputs';
    [['Start (sec)','start'],['End (sec)','end']].forEach(([label,key])=>{
      const wrap=document.createElement('label');wrap.className='timing-field';wrap.append(document.createTextNode(label));
      const input=document.createElement('input');input.type='number';input.min='0';input.step='0.1';input.value=timing[key].toFixed(1);input.setAttribute('aria-label',label+' for verse '+timing.number);
      input.addEventListener('change',()=>{
        const value=Number(input.value);
        if(!Number.isFinite(value)||value<0){input.value=timing[key].toFixed(1);return}
        timing[key]=Math.round(value*10)/10;
        if(timing.end<=timing.start){if(key==='start')timing.end=timing.start+0.1;else timing.start=Math.max(0,timing.end-0.1)}
        saveVerseTimings();renderTimingRows();
      });
      wrap.append(input);controls.append(wrap);
    });
    const actions=document.createElement('div');actions.className='timing-actions';
    const alignStart=document.createElement('button');alignStart.type='button';alignStart.className='secondary';alignStart.textContent='Align after previous';
    alignStart.disabled=index===0;
    alignStart.addEventListener('click',()=>{timing.start=verseTimings[index-1].end;if(timing.end<=timing.start)timing.end=timing.start+0.1;saveVerseTimings();renderTimingRows()});
    const alignEnd=document.createElement('button');alignEnd.type='button';alignEnd.className='secondary';alignEnd.textContent='End at next verse';
    alignEnd.disabled=index===verseTimings.length-1;
    alignEnd.addEventListener('click',()=>{timing.end=verseTimings[index+1].start;if(timing.end<=timing.start)timing.start=Math.max(0,timing.end-0.1);saveVerseTimings();renderTimingRows()});
    actions.append(alignStart,alignEnd);
    row.append(top,arabic,english,controls,actions);host.append(row);
  });
}
$('#load-editor-verses').onclick=()=>{if(!currentVerses.length){setStatus('Load Quran verses before editing timings.',true);return}buildVerseTimings()};
$('#reset-timings').onclick=()=>{try{localStorage.removeItem(timingStorageKey())}catch(error){}buildVerseTimings()};

function renderVerse(index){const v=currentVerses[index];if(!v)return;$('.arabic-preview').textContent=v.arabic;$('.translation-preview').textContent=v.english;$('.surah-preview').textContent='VERSE '+v.numberInSurah+' · '+surahSelect.options[surahSelect.selectedIndex].text}
surahSelect.addEventListener('change',loadVerses);$('#verse-range').addEventListener('change',e=>{const index=e.target.value==='all'?0:currentVerses.findIndex(v=>v.numberInSurah===Number(e.target.value));renderVerse(index)});
let recitationAudio=new Audio();let recitationTracks=[];let recitationIndex=0;let recitationBusy=false;
function audioStatus(message,error=false){const el=$('#audio-status');if(el){el.textContent=message;el.style.color=error?'#e3a18f':'#a9c5a7'}}
function stopRecitation(){stopCanvasPreview();previewTracks=[];recitationAudio.pause();recitationAudio.removeAttribute('src');recitationAudio.load();recitationTracks=[];recitationIndex=0;recitationBusy=false;$('#play-recitation').textContent='▶ Play recitation';audioStatus('Playback stopped.')}
async function playRecitation(){
  if(!reciterSelect.value)return audioStatus('Choose a reciter first.',true);
  if(recitationBusy && recitationAudio.paused && recitationAudio.src){recitationAudio.play().then(()=>{$('#play-recitation').textContent='Ⅱ Pause recitation'}).catch(()=>audioStatus('Audio playback was blocked. Tap play again.',true));return}
  if(recitationBusy && !recitationAudio.paused){recitationAudio.pause();$('#play-recitation').textContent='▶ Resume recitation';audioStatus('Paused.');return}
  try{
    audioStatus('Loading recitation audio…');
    const result=await QuranData.recitation(Number(surahSelect.value),reciterSelect.value);
    const selected=$('#verse-range').value;
    const start=selected==='all'?1:Number(selected);
    recitationTracks=result.ayahs.filter(x=>selected==='all'||x.numberInSurah===start);
    if(!recitationTracks.length)throw new Error('No audio tracks found for this selection.');
    recitationIndex=0;recitationBusy=true;
    playCurrentTrack();
  }catch(error){recitationBusy=false;audioStatus(error.message||'Could not load recitation audio.',true)}
}
function playCurrentTrack(){
  const track=recitationTracks[recitationIndex];
  if(!track){recitationBusy=false;$('#play-recitation').textContent='▶ Play recitation';audioStatus('Recitation finished.');return}
  const verseIndex=currentVerses.findIndex(v=>v.numberInSurah===track.numberInSurah);
  if(verseIndex>=0)renderVerse(verseIndex);
  audioStatus('Playing verse '+track.numberInSurah+' of '+currentVerses.length+'…');
  recitationAudio.src=track.audioUrl;
  recitationAudio.play().then(()=>$('#play-recitation').textContent='Ⅱ Pause recitation').catch(()=>{recitationBusy=false;audioStatus('Playback could not start. Check your connection and tap play again.',true)});
}
recitationAudio.addEventListener('ended',()=>{recitationIndex++;playCurrentTrack()});
recitationAudio.addEventListener('error',()=>{if(recitationBusy){recitationBusy=false;audioStatus('This audio track could not be loaded. Try another reciter.',true);$('#play-recitation').textContent='▶ Play recitation'}});
$('#play-recitation').onclick=playRecitation;
$('#stop-recitation').onclick=stopRecitation;
surahSelect.addEventListener('change',()=>{stopRecitation();previewTracks=[];previewIndex=0;});
reciterSelect.addEventListener('change',()=>{stopRecitation();previewTracks=[];previewIndex=0;});
function updateReciterList(){const list=$('.reciter-list');list.innerHTML=QuranData.audioEditions.map(r=>'<div><span>'+r.name+'</span><button class="secondary" data-reciter="'+r.id+'">Select</button></div>').join('');list.querySelectorAll('button').forEach(b=>b.onclick=()=>{reciterSelect.value=b.dataset.reciter;show('studio')})}
$('#auto-create').onclick=()=>{if(!fileInput.files[0])return setStatus('Upload background footage first.',true);if(!reciterSelect.value)return setStatus('Choose a reciter first.',true);setStatus('Your video setup is ready. You can preview the selected recitation. MP4 rendering still needs a verified timing source and FFmpeg worker.',true)};
$('#export-top').onclick=()=>setStatus('Export will be enabled after the rendering service is connected.',true);

fillReciters();updateReciterList();loadSurahs();

async function startAutomaticRender(){
 if(!fileInput.files[0])throw new Error('Upload your background footage first.');
 if(!reciterSelect.value)throw new Error('Choose a reciter first.');
 if(!currentVerses.length)throw new Error('Wait for the selected Surah to load.');
 const automaticTiming=$('#audio-derived-timing')?.checked!==false;
 const selectedForValidation=$('#verse-range').value==='all'?currentVerses:currentVerses.filter(v=>v.numberInSurah===Number($('#verse-range').value));
 if(!automaticTiming){
  if(!selectedForValidation.length)throw new Error('Choose a valid verse range.');
  let previousEnd=0;
  for(const verse of selectedForValidation){const t=verseTimings.find(item=>item.number===verse.numberInSurah);if(!t||t.end<=t.start||t.start<previousEnd)throw new Error('Check the manual timing for verse '+verse.numberInSurah+'.');previousEnd=t.end;}
 }
 setStatus('Preparing video project…');
 const created=await fetch('/api/projects',{method:'POST'});if(!created.ok)throw new Error('Rendering service is unavailable. Deploy the Node backend with FFmpeg first.');
 const project=await created.json();
 const form=new FormData();form.append('video',fileInput.files[0]);
 const uploaded=await fetch('/api/projects/'+project.id+'/background',{method:'POST',body:form});
 if(!uploaded.ok){const e=await uploaded.json();throw new Error(e.error||'Background upload failed.')}
 setStatus('Loading recitation tracks…');
 const recitation=await QuranData.recitation(Number(surahSelect.value),reciterSelect.value);
 const selectedVerse=$('#verse-range').value;
 const selectedVerses=selectedVerse==='all'?currentVerses:currentVerses.filter(v=>v.numberInSurah===Number(selectedVerse));
 const selectedAudio=recitation.ayahs.filter(v=>selectedVerse==='all'||v.numberInSurah===Number(selectedVerse));
 const firstManualTiming=automaticTiming?null:verseTimings.find(t=>t.number===selectedVerses[0]?.numberInSurah);
 const timingOffset=firstManualTiming?.start||0;
 const verses=selectedVerses.map(v=>{const timing=automaticTiming?null:verseTimings.find(t=>t.number===v.numberInSurah);return {number:v.numberInSurah,arabic:v.arabic,english:v.english,...(timing?{start:timing.start-timingOffset,end:timing.end-timingOffset}:{})}});
 const response=await fetch('/api/projects/'+project.id+'/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({audioUrls:selectedAudio.map(v=>v.audioUrl),verses,timingMode:automaticTiming?'audio':'manual',subtitleStyle:$('#canvas').dataset.style||'classic',showArabic:$('#arabic-toggle').checked,showEnglish:$('#english-toggle').checked,arabicFontSize:Number($('#arabic-size')?.value||38),textColor:$('#text-color')?.value||'#FFFFFF',sourceVolume:Number($('#source-volume').value)/100,aspectRatio:$('#aspect-ratio').value,subtitlePosition:$('#subtitle-position')?.value||'Lower centre',englishFontSize:Number($('#english-size')?.value||16)})});
 const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not start rendering.');
 setStatus('Rendering your MP4…');
 while(true){await new Promise(resolve=>setTimeout(resolve,2500));const check=await fetch('/api/jobs/'+result.jobId);const job=await check.json();if(!check.ok)throw new Error(job.error||'Render status unavailable.');if(job.status==='running')setStatus('Rendering your MP4… '+(job.progress||0)+'%');if(job.status==='complete'){setStatus('Your MP4 is ready. Subtitle timing: '+(job.timingMode==='audio'?'measured from recitation audio':'manual editor timings')+'.');let link=$('#render-download');if(!link){link=document.createElement('a');link.id='render-download';link.className='render-download';$('#auto-create').after(link)}link.href=job.downloadUrl;link.download='quran-video.mp4';link.textContent='Download your Quran video';return}if(job.status==='failed')throw new Error(job.error||'Rendering failed.')}
}
$('#auto-create').onclick=async()=>{const b=$('#auto-create');b.disabled=true;b.textContent='Preparing render…';try{await startAutomaticRender()}catch(e){setStatus(e.message,true)}finally{b.disabled=false;b.textContent='✦ Generate video automatically'}};
$('#export-top').onclick=()=>$('#auto-create').click();
