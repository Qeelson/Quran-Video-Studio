// Tap at the end of each ayah, so a whole-Surah recording can be used in a video.
(function(){
  const $=s=>document.querySelector(s);
  const field=$('#reciter')?.closest('.field-group');
  if(!field)return;
  const make=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node};
  const open=make('button',{type:'button',className:'secondary',textContent:'Mark ayahs'});
  const note=make('p',{className:'hint',textContent:'This recording is one file per Surah. Mark where each ayah ends, once.'});
  const row=make('div',{className:'studio-marks hidden'},note,open);
  field.append(row);
  const current=()=>QuranData.availableReciters.find(r=>r.id===$('#reciter').value);
  const show=()=>{const item=current();row.classList.toggle('hidden',!(item&&item.source==='mp3quran-surah'&&item.textEdition))};
  $('#reciter').addEventListener('change',show);
  show();

  const title=make('h3',{textContent:'Mark ayahs'}),close=make('button',{type:'button',className:'secondary',textContent:'Done'});
  const which=make('p',{className:'eyebrow'}),text=make('p',{className:'mark-arabic',dir:'rtl',lang:'ar'}),status=make('p',{className:'hint'});
  status.setAttribute('role','status');
  const tap=make('button',{type:'button',className:'primary mark-tap'});
  const back=make('button',{type:'button',className:'secondary',textContent:'↺ 5s'}),play=make('button',{type:'button',className:'secondary',textContent:'▶ Play'});
  const forward=make('button',{type:'button',className:'secondary',textContent:'5s ↻'}),undo=make('button',{type:'button',className:'secondary',textContent:'Undo'});
  const again=make('button',{type:'button',className:'secondary',textContent:'Start again'});
  const dialog=make('dialog',{className:'line-timing-dialog mark-dialog'},
    make('div',{className:'mark-head'},title,close),which,text,status,tap,
    make('div',{className:'mark-controls'},back,play,forward),make('div',{className:'mark-controls'},undo,again));
  document.body.append(dialog);

  const audio=new Audio();
  let id='',surah=0,verses=[],marks={},start=null;
  const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const done=v=>Number.isFinite(marks[v.numberInSurah]?.[1]);
  const next=()=>verses.find(v=>!done(v));
  const last=()=>[...verses].reverse().find(done);
  function draw(){
    const verse=next();
    which.textContent=verse?'Ayah '+verse.numberInSurah+' · '+verses.filter(done).length+' of '+verses.length+' marked':'All '+verses.length+' ayahs are marked';
    text.textContent=verse?verse.arabic:'';
    tap.hidden=!verse;
    if(verse)tap.textContent=start===null?'Ayah '+verse.numberInSurah+' starts now':'Ayah '+verse.numberInSurah+' ends now';
    status.textContent=!verse?'Saved. Close this and preview your video.':
      start===null?'Play, and tap where this ayah begins'+(verse.numberInSurah===1&&surah!==9?' (with the Bismillah).':'.'):'Tap as soon as this ayah finishes.  '+clock(audio.currentTime);
    play.textContent=audio.paused?'▶ Play':'❚❚ Pause';
    undo.disabled=start===null&&!last();
  }
  function save(){if(!QuranData.saveAyahMarks(id,surah,marks))status.textContent='This phone would not save the marks.'}
  // Continue after the ayah marked just before the next one.
  function resume(){
    const verse=next(),before=verse&&marks[verse.numberInSurah-1];
    start=Number.isFinite(before?.[1])?before[1]:null;
    if(start!==null)audio.currentTime=start/1000;
  }
  tap.onclick=()=>{
    const verse=next(),now=Math.round(audio.currentTime*1000);
    if(!verse)return;
    if(start===null){
      if(audio.paused){audio.play().catch(()=>{});if(!now){status.textContent='Listen first, then tap where the ayah begins.';return}}
      start=now;return draw();
    }
    if(now<=start+300){status.textContent='Let the ayah play before you tap.';return}
    marks[verse.numberInSurah]=[start,now];start=now;save();
    if(!next())audio.pause();
    else if(next().numberInSurah!==verse.numberInSurah+1)resume();
    draw();
  };
  undo.onclick=()=>{
    const verse=next(),previous=last();
    // First take back a start that has no end yet.
    if(start!==null&&verse&&!Number.isFinite(marks[verse.numberInSurah-1]?.[1])){audio.currentTime=Math.max(0,start/1000-2);start=null;return draw()}
    if(!previous)return;
    const [from]=marks[previous.numberInSurah];delete marks[previous.numberInSurah];save();
    start=from;audio.currentTime=from/1000;draw();
  };
  again.onclick=()=>{verses.forEach(v=>delete marks[v.numberInSurah]);save();start=null;audio.currentTime=0;audio.pause();draw()};
  play.onclick=()=>{if(audio.paused)audio.play().catch(()=>{status.textContent='Could not play this recording. Check your connection.'});else audio.pause()};
  back.onclick=()=>{audio.currentTime=Math.max(0,audio.currentTime-5)};
  forward.onclick=()=>{audio.currentTime+=5};
  audio.onplay=audio.onpause=draw;
  audio.ontimeupdate=()=>{if(start!==null&&next())status.textContent='Tap as soon as this ayah finishes.  '+clock(audio.currentTime)};
  audio.onerror=()=>{if(dialog.open)status.textContent='This Surah could not be loaded from this reciter.'};
  close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>audio.pause());
  open.onclick=async()=>{
    const range=getVerseSelection(),item=current();
    verses=currentVerses.filter(v=>Number(v.numberInSurah)>=range.start&&Number(v.numberInSurah)<=range.end&&Number(v.numberInSurah)>0);
    if(!item||!verses.length){setStatus('Wait for the verses to load first.',true);return}
    stopContinuousPlayback();
    id=item.id;surah=Number($('#surah').value);marks={...QuranData.ayahMarks(id,surah)};start=null;
    const url=await window.QuranOffline?.wholeUrl(surah,id).catch(()=>null)||QuranData.wholeUrl(item,surah);
    audio.src=url;
    audio.addEventListener('loadedmetadata',()=>{resume();draw()},{once:true});
    draw();dialog.showModal();
  };
})();
