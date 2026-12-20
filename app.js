const $=s=>document.querySelector(s);const $$=s=>document.querySelectorAll(s);
function show(view){['studio','projects','reciters'].forEach(v=>$('#'+v+'-view').classList.toggle('hidden',v!==view));$('#editor-view').classList.add('hidden');$('#page-title').textContent=view==='studio'?'Create a video':view==='projects'?'My projects':'Reciter library';$$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.view===view))}
$$('.nav').forEach(n=>n.addEventListener('click',()=>show(n.dataset.view)));
$('#open-editor').onclick=()=>{$('#studio-view').classList.add('hidden');$('#editor-view').classList.remove('hidden');$('#page-title').textContent='Advanced editor'};
$('#back-studio').onclick=()=>show('studio');$('#new-project').onclick=()=>show('studio');
const fileInput=$('#video-file');fileInput.addEventListener('change',()=>{const f=fileInput.files[0];if(!f)return;$('#file-name').textContent=f.name;const url=URL.createObjectURL(f);let video=$('#uploaded-video');if(!video){video=document.createElement('video');video.id='uploaded-video';video.muted=true;video.loop=true;video.playsInline=true;video.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';$('#canvas').prepend(video)}video.src=url;video.play().catch(()=>{});$('.canvas-empty').style.display='none'});
$('#source-volume').addEventListener('input',e=>{const v=Number(e.target.value);$('#mute-state').textContent=v+'%'+(v===0?' · Muted':'');const video=$('#uploaded-video');if(video)video.volume=v/100});
$$('.style-choice').forEach(b=>b.onclick=()=>{$$('.style-choice').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('#canvas').dataset.style=b.dataset.style});
$('#arabic-toggle').onchange=e=>$('.arabic-preview').style.display=e.target.checked?'block':'none';$('#english-toggle').onchange=e=>$('.translation-preview').style.display=e.target.checked?'block':'none';
$('#arabic-size').oninput=e=>{$('.arabic-preview').style.fontSize=e.target.value+'px';$('#arabic-size-out').textContent=e.target.value+' px'};$('#english-size').oninput=e=>{$('.translation-preview').style.fontSize=e.target.value+'px';$('#english-size-out').textContent=e.target.value+' px'};
$('#text-color').oninput=e=>{$('.arabic-preview').style.color=e.target.value;$('.translation-preview').style.color=e.target.value};
$('#subtitle-position').onchange=e=>{$('.canvas-content').style.alignSelf=e.target.value==='Upper centre'?'flex-start':e.target.value==='Lower centre'?'flex-end':'center'};
$('#play-preview').onclick=()=>{const v=$('#uploaded-video');if(!v)return;v.paused?v.play():v.pause();$('#play-preview').textContent=v.paused?'▶ Preview':'Ⅱ Pause'};
const reciterSelect=$('#reciter'),surahSelect=$('#surah');let currentVerses=[];
function setStatus(message,error=false){let el=$('#data-status');if(!el){el=document.createElement('p');el.id='data-status';el.className='hint';$('#auto-create').before(el)}el.textContent=message;el.style.color=error?'#e3a18f':'#a9c5a7'}
function fillReciters(){reciterSelect.innerHTML='<option value="">Choose a reciter</option>'+QuranData.audioEditions.map(r=>'<option value="'+r.id+'">'+r.name+'</option>').join('')}
async function loadSurahs(){try{const list=await QuranData.surahs();surahSelect.innerHTML=list.map(s=>'<option value="'+s.number+'">'+s.number+' · '+s.englishName+'</option>').join('');await loadVerses();setStatus('Quran text and English translation are connected.')}catch(e){setStatus('Could not load Quran data. Check your connection and try again.',true)}}
async function loadVerses(){try{currentVerses=await QuranData.verses(Number(surahSelect.value));const select=$('#verse-range');select.innerHTML='<option value="all">All verses ('+currentVerses.length+')</option>'+currentVerses.map(v=>'<option value="'+v.numberInSurah+'">'+v.numberInSurah+'</option>').join('');renderVerse(0)}catch(e){setStatus('Unable to load this Surah right now.',true)}}
function renderVerse(index){const v=currentVerses[index];if(!v)return;$('.arabic-preview').textContent=v.arabic;$('.translation-preview').textContent=v.english;$('.surah-preview').textContent='VERSE '+v.numberInSurah+' · '+surahSelect.options[surahSelect.selectedIndex].text}
surahSelect.addEventListener('change',loadVerses);$('#verse-range').addEventListener('change',e=>{const index=e.target.value==='all'?0:currentVerses.findIndex(v=>v.numberInSurah===Number(e.target.value));renderVerse(index)});
let recitationAudio=new Audio();let recitationTracks=[];let recitationIndex=0;let recitationBusy=false;
function audioStatus(message,error=false){const el=$('#audio-status');if(el){el.textContent=message;el.style.color=error?'#e3a18f':'#a9c5a7'}}
function stopRecitation(){recitationAudio.pause();recitationAudio.removeAttribute('src');recitationAudio.load();recitationTracks=[];recitationIndex=0;recitationBusy=false;$('#play-recitation').textContent='▶ Play recitation';audioStatus('Playback stopped.')}
async function playRecitation(){
  if(!reciterSelect.value)return audioStatus('Choose a reciter first.',true);
  if(recitationBusy && recitationAudio.paused && recitationAudio.src){recitationAudio.play().then(()=>{$('#play-recitation').textContent='Ⅱ Pause recitation'}).catch(()=>audioStatus('Audio playback was blocked. Tap play again.',true));return}
  if(recitationBusy && !recitationAudio.paused){recitationAudio.pause();$('#play-recitation').textContent='▶ Resume recitation';audioStatus('Paused.');return}
  try{
    audioStatus('Loading recitation audio…');
    const result=await QuranData.recitation(Number(surahSelect.value),reciterSelect.value);
    const selected=$('#verse-range').value;
    const start=selected==='all'?1:Number(selected);
    recitationTracks=result.ayahs.filter(x=>x.numberInSurah>=start);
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
surahSelect.addEventListener('change',stopRecitation);
reciterSelect.addEventListener('change',stopRecitation);
function updateReciterList(){const list=$('.reciter-list');list.innerHTML=QuranData.audioEditions.map(r=>'<div><span>'+r.name+'</span><button class="secondary" data-reciter="'+r.id+'">Select</button></div>').join('');list.querySelectorAll('button').forEach(b=>b.onclick=()=>{reciterSelect.value=b.dataset.reciter;show('studio')})}
$('#auto-create').onclick=()=>{if(!fileInput.files[0])return setStatus('Upload background footage first.',true);if(!reciterSelect.value)return setStatus('Choose a reciter first.',true);setStatus('Your video setup is ready. You can preview the selected recitation. MP4 rendering still needs a verified timing source and FFmpeg worker.',true)};
$('#export-top').onclick=()=>setStatus('Export will be enabled after the rendering service is connected.',true);
$('#add-verse').onclick=()=>{const box=$('.verse-placeholder').parentElement;const row=document.createElement('div');row.className='verse-placeholder';row.innerHTML='<b>+</b><span>New verse timing row</span><small>Timing source required</small>';box.insertBefore(row,$('#add-verse'))};
fillReciters();updateReciterList();loadSurahs();