/* Stage 2: Quran memorisation, spaced revision and reading plans. Device-local progress. */
(() => {
  'use strict';
  const KEY='quranStudioStage2';
  const $=s=>document.querySelector(s);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}};
  const state=()=>({hifz:[],plan:null,logs:{},activity:{},...read()});
  const touch=data=>{data.activity=data.activity||{};data.activity[today()]=true};
  // Days in a row with some memorising, revising or reading. Today not being done yet does not break it.
  const streak=data=>{let n=0;const day=new Date();if(!data.activity?.[dateKey(day)])day.setDate(day.getDate()-1);while(data.activity?.[dateKey(day)]){n++;day.setDate(day.getDate()-1)}return n};
  const PAGES=604;
  const write=data=>{try{localStorage.setItem(KEY,JSON.stringify(data));document.dispatchEvent(new CustomEvent('quran:stage2-updated'))}catch(e){console.warn('Stage 2 progress could not be saved',e)}};
  const dateKey=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const today=()=>dateKey();
  const edition=()=>{try{const p=JSON.parse(localStorage.getItem('quranStudioProfile')||'{}');return window.QuranData?.textEditionForReciter(p.reciter||'abu-bakr-shatri')||p.reciter||'hafs'}catch(e){return 'hafs'}};
  const key=(s,a,e=edition())=>e+':'+Number(s)+':'+Number(a);
  const currentAyah=()=>{
    const all=[...document.querySelectorAll('#verses .verse[data-index]')];
    if(!all.length)return null;
    let active=document.querySelector('#verses .verse.active')||all[0];
    const readNumber=node=>Number(node?.querySelector('.verse-number')?.textContent?.trim()||node?.querySelector('.ayah-end')?.getAttribute('aria-label')?.match(/\d+/)?.[0]||0);
    let ayah=readNumber(active),arabic=active?.querySelector('.verse-arabic')?.textContent?.trim()||'';
    if(!ayah){
      const index=Number(active?.dataset.index||0);
      const next=all.find(node=>Number(node.dataset.index)>index&&readNumber(node)>0);
      if(next){active=next;ayah=readNumber(next);arabic=next.querySelector('.verse-arabic')?.textContent?.trim()||''}
    }
    const surah=Number($('#surah-jump')?.value||0);
    if(!surah||!ayah||!arabic)return null;
    return {surah,ayah,arabic,textEdition:edition()};
  };
  const getItem=(s,a,e)=>state().hifz.find(x=>x.key===key(s,a,e));
  function ensureView(){
    if($('#stage2-view'))return;
    const section=document.createElement('section');section.id='stage2-view';section.className='hidden s2-view';
    section.innerHTML='<div class="s2-tabs" role="tablist"><button type="button" data-s2-tab="today" aria-pressed="true">Today</button><button type="button" data-s2-tab="hifz" aria-pressed="false">Hifz</button><button type="button" data-s2-tab="review" aria-pressed="false">Muraja’ah</button><button type="button" data-s2-tab="plan" aria-pressed="false">Reading plan</button></div><div id="s2-today-panel" class="s2-panel"></div><div id="s2-hifz-panel" class="s2-panel hidden"></div><div id="s2-review-panel" class="s2-panel hidden"></div><div id="s2-plan-panel" class="s2-panel hidden"></div><div id="s2-lesson" class="s2-panel hidden"></div><p class="s2-note">Your memorisation records and reading plan are saved on this device.</p>';
    const main=$('.main');const footer=main?.querySelector('footer');if(footer)footer.before(section);else main?.append(section);
    section.addEventListener('click',onClick);
    section.addEventListener('change',onChange);
    render();
  }
  let revealed=false,lesson=null,todayToken=0,todayProblem='',selectedAyah=null,selectionSurah=1,surahCatalog=[],selectionVerses=[],loadedSelectionSurah=0,selectionLoadToken=0,hideMode='some',times=3;
  const shown=new Set();
  const surahName=n=>surahCatalog.find(x=>Number(x.number)===Number(n))?.englishName||'Surah '+n;
  const label=x=>esc(surahName(x.surah))+' '+Number(x.surah)+':'+Number(x.ayah);
  const practiceAyah=()=>selectedAyah||currentAyah();
  const button=(action,text,extra='',cls='secondary')=>'<button type="button" class="'+cls+'" data-s2-action="'+action+'" '+extra+'>'+text+'</button>';
  const reciterId=()=>{try{return JSON.parse(localStorage.getItem('quranStudioProfile')||'{}').reciter||'abu-bakr-shatri'}catch(e){return 'abu-bakr-shatri'}};
  async function setupAyahSelector(){
    try{
      surahCatalog=await window.QuranData.surahs();
      const current=currentAyah(), initial=current||{surah:1,ayah:1};
      selectionSurah=Number(initial.surah)||1;
      const select=$('#s2-surah-select');
      if(select)select.innerHTML=surahCatalog.map(x=>'<option value="'+Number(x.number)+'">'+Number(x.number)+'. '+esc(x.englishName)+'</option>').join('');
      if(select)select.value=String(selectionSurah);
      await loadSelectedAyah(Number(initial.ayah)||1);
    }catch(error){const host=$('#s2-hifz-panel');if(host)host.insertAdjacentHTML('afterbegin','<p class="s2-status" role="status">Could not load the Surah list. Check your connection and try again.</p>');}
  }
  async function loadSelectedAyah(ayahNumber){
    const token=++selectionLoadToken,select=$('#s2-ayah-select');
    try{
      if(!selectionVerses.length||loadedSelectionSurah!==selectionSurah){
        const reciter=(()=>{try{return JSON.parse(localStorage.getItem('quranStudioProfile')||'{}').reciter||'abu-bakr-shatri'}catch(_){return 'abu-bakr-shatri'}})();
        const loaded=await window.QuranData.verses(selectionSurah,reciter);if(token!==selectionLoadToken)return;selectionVerses=loaded;loadedSelectionSurah=selectionSurah;
      }
      if(token!==selectionLoadToken)return;
      const chosen=selectionVerses.find(x=>Number(x.numberInSurah)===Number(ayahNumber));
      if(!chosen)throw new Error('That ayah is not available in the selected text edition.');
      selectedAyah={surah:selectionSurah,ayah:Number(chosen.numberInSurah),arabic:String(chosen.arabic||''),english:String(chosen.english||''),textEdition:edition()};
      if(select){select.innerHTML=selectionVerses.filter(x=>Number(x.numberInSurah)>0).map(x=>'<option value="'+Number(x.numberInSurah)+'">Ayah '+Number(x.numberInSurah)+'</option>').join('');select.value=String(selectedAyah.ayah);}
      renderHifz();renderToday();
    }catch(error){if(token!==selectionLoadToken)return;selectedAyah=null;const host=$('#s2-hifz-panel');if(host)host.insertAdjacentHTML('afterbegin','<p class="s2-status" role="status">'+esc(error.message||'Could not load this ayah.')+'</p>');}
  }
  const ayahCount=()=>Number(surahCatalog.find(x=>Number(x.number)===selectionSurah)?.numberOfAyahs)||1;
  const options=(from,to,chosen)=>Array.from({length:Math.max(0,to-from+1)},(_,i)=>'<option value="'+(from+i)+'" '+(from+i===chosen?'selected':'')+'>Ayah '+(from+i)+'</option>').join('');
  function practiceText(current,practice,mode=hideMode){
    if(!practice||revealed)return esc(current.arabic);
    const words=current.arabic.split(/\s+/).filter(Boolean);
    return words.map((w,i)=>{
      const hidden=mode!=='some'||i%3===1||i===words.length-1;
      if(!hidden||shown.has(i))return esc(w);
      const first=mode==='letters'?(w.match(/^\P{M}\p{M}*/u)?.[0]||''):'';
      return '<button type="button" class="s2-hidden-word" data-s2-action="show-word" data-word="'+i+'" aria-label="Hidden word, tap to show">'+esc(first)+'•••</button>';
    }).join(' ');
  }
  const row=x=>'<article class="s2-review-row"><div><b>'+label(x)+'</b><small>'+esc(x.status)+' · '+(x.dueAt<=Date.now()?'Due now':'Due '+new Date(x.dueAt).toLocaleDateString())+'</small></div><div class="s2-row-actions"><button type="button" class="secondary" data-s2-action="open-review" data-key="'+esc(x.key)+'">Practise</button><button type="button" class="secondary" data-s2-action="remove" data-key="'+esc(x.key)+'" aria-label="Remove '+label(x)+'">✕</button></div></article>';
  // Record yourself, then play it beside the reciter. Only the last recording is kept,
  // in memory: it is dropped when the ayah changes or the screen is left.
  const mine={key:'',url:'',recorder:null,audio:new Audio(),note:''};
  const recording=()=>!!mine.recorder;
  function stopRecording(){const r=mine.recorder;mine.recorder=null;if(r&&r.state!=='inactive')r.stop()}
  function dropRecording(){
    mine.audio.pause();const r=mine.recorder;mine.recorder=null;
    if(r){r.onstop=()=>r.stream.getTracks().forEach(t=>t.stop());if(r.state!=='inactive')r.stop()}
    if(mine.url)URL.revokeObjectURL(mine.url);mine.url='';mine.key='';mine.note='';
  }
  async function startRecording(id){
    dropRecording();AyahPlayer.stop();mine.key=id;
    let stream;
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
    catch(error){mine.note='The microphone is not available. Allow microphone access for this app, then try again.';rerender();return}
    // The ayah or screen may have changed while the phone was asking for permission.
    if(mine.key!==id||mine.recorder||document.body.dataset.view!=='stage2'){stream.getTracks().forEach(t=>t.stop());return}
    const recorder=new MediaRecorder(stream),chunks=[];
    recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)};
    recorder.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      if(mine.key!==id)return;
      mine.url=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType}));mine.note='Listen to yourself, then to the reciter.';rerender();
    };
    mine.recorder=recorder;mine.note='Recording… recite, then tap Stop.';recorder.start();rerender();
  }
  function recordRow(current,button){
    const id=key(current.surah,current.ayah,current.textEdition);
    if(mine.key&&mine.key!==id)dropRecording();
    return '<div class="s2-actions s2-record">'+button('record',recording()?'■ Stop recording':mine.url?'● Record again':'● Record yourself')+
      (mine.url?button('play-mine','▶ My recording')+button('play-reciter','▶ Reciter'):'')+
      '<span class="s2-repeat-status" aria-live="polite">'+(mine.note||'Recite, then compare with the reciter.')+'</span></div>';
  }
  const rerender=()=>lesson?renderLesson():renderHifz();
  document.addEventListener('viewchange',dropRecording);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRecording()});
  function renderHifz(){
    const host=$('#s2-hifz-panel');if(!host)return;
    const data=state(),current=practiceAyah(),item=current?getItem(current.surah,current.ayah,current.textEdition):null;
    const due=data.hifz.filter(x=>x.dueAt<=Date.now()).length,total=ayahCount();
    const open=host.querySelector('details')?.open;
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">MEMORISATION MODE</span><h3>Choose what to memorise</h3><p>Pick one ayah, or add a range of ayahs at once.</p></div></div>'+
      '<div class="s2-ayah-picker"><label for="s2-surah-select">Surah<select id="s2-surah-select">'+surahCatalog.map(x=>'<option value="'+Number(x.number)+'" '+(Number(x.number)===selectionSurah?'selected':'')+'>'+Number(x.number)+'. '+esc(x.englishName)+'</option>').join('')+'</select></label><label for="s2-ayah-select">Ayah<select id="s2-ayah-select">'+options(1,total,Number(current?.ayah))+'</select></label><label for="s2-ayah-to">Up to ayah<select id="s2-ayah-to">'+options(Number(current?.ayah)||1,total,Number(current?.ayah)||1)+'</select></label>'+button('add-range','Add range to Hifz')+'</div>'+
      (current?'<article class="s2-current"><div class="s2-reference">'+label(current)+'</div><p class="s2-arabic" dir="rtl" lang="ar">'+esc(current.arabic)+'</p>'+(current.english?'<p class="s2-meaning">'+esc(current.english)+'</p>':'')+
        '<div class="s2-actions">'+button('practise-selected','Practise step by step','','primary')+button('add-current',item?'Saved to Hifz':'Add to Hifz')+'</div>'+
        '<details class="s2-more"'+(open?' open':'')+'><summary>Listening options</summary><div class="s2-actions">'+button('repeat-ayah','▶ Play ayah')+button('play-range','▶ Play range')+button('repeat-surah','▶ Play Surah')+button('repeat-off','■ Stop')+'<label class="s2-times">Times <select id="s2-times">'+[1,3,5,10,0].map(n=>'<option value="'+n+'"'+(n===times?' selected':'')+'>'+(n||'Until stopped')+'</option>').join('')+'</select></label><span id="s2-repeat-status" class="s2-repeat-status" aria-live="polite"></span></div></details>'+
        (item?'<p class="s2-status">Status: '+esc(item.status)+' · '+(item.dueAt<=Date.now()?'Due for revision':'Next review '+new Date(item.dueAt).toLocaleDateString())+'</p>':'')+'</article>':'<div class="s2-empty">Choose a Surah and ayah to start memorising.</div>')+
      '<div class="s2-summary-grid"><div><b>'+data.hifz.filter(x=>x.status==='memorised').length+'</b><span>Memorised</span></div><div><b>'+due+'</b><span>Due to revise</span></div><div><b>'+data.hifz.length+'</b><span>In your list</span></div></div>'+
      (data.hifz.length?'<h4>Your memorisation list</h4>'+data.hifz.slice().sort((a,b)=>a.surah-b.surah||a.ayah-b.ayah).map(row).join(''):'<div class="s2-empty">Your saved ayahs will appear here.</div>');
  }
  /* ---------- Today: the daily goal, revision and reading in one place ---------- */
  const goalSig=g=>[g.per,g.path,g.from,edition()].join('|');
  // Today's new ayahs are chosen once a day, so the list does not move while you work through it.
  async function chooseToday(){
    const data=state(),goal=data.goal;if(!goal)return;
    const sig=goalSig(goal);if(data.today?.date===today()&&data.today.sig===sig)return;
    const token=++todayToken,e=edition(),have=new Set(data.hifz.map(x=>x.key)),items=[];
    const order=goal.path==='amma'?Array.from({length:114},(_,i)=>114-i):Array.from({length:115-goal.from},(_,i)=>goal.from+i);
    for(const surah of order){
      if(items.length>=goal.per)break;
      const count=Number(surahCatalog.find(x=>Number(x.number)===surah)?.numberOfAyahs)||0;
      if(count&&data.hifz.filter(x=>x.surah===surah&&x.textEdition===e).length>=count)continue;
      const list=await window.QuranData.verses(surah,reciterId());if(token!==todayToken)return;
      for(const x of list){
        const ayah=Number(x.numberInSurah);if(!ayah||have.has(key(surah,ayah,e)))continue;
        items.push({surah,ayah,textEdition:e,arabic:String(x.arabic||''),english:String(x.english||'')});
        if(items.length>=goal.per)break;
      }
    }
    const fresh=state();fresh.today={date:today(),sig,items};write(fresh);
  }
  function loadToday(){
    todayProblem='';
    chooseToday().then(renderToday).catch(()=>{todayProblem='Could not load today’s new ayahs. Check your connection and try again.';renderToday()});
  }
  function todayWork(data){
    const have=new Set(data.hifz.map(x=>x.key));
    const ready=data.goal&&data.today?.date===today()&&data.today.sig===goalSig(data.goal);
    const items=ready?data.today.items:[];
    const fresh=items.filter(x=>!have.has(key(x.surah,x.ayah,x.textEdition)));
    const due=data.hifz.filter(x=>x.dueAt<=Date.now()).sort((a,b)=>a.dueAt-b.dueAt);
    return {ready,items,fresh,due};
  }
  const goalForm=goal=>'<div class="s2-goal"><label>New ayahs a day<select id="s2-goal-per">'+[1,2,3,5,7,10].map(n=>'<option value="'+n+'"'+(n===(goal?.per||3)?' selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Where to start<select id="s2-goal-from"><option value="amma"'+(goal?.path!=='from'?' selected':'')+'>Juz Amma first (An-Nas backwards)</option>'+surahCatalog.map(x=>'<option value="'+Number(x.number)+'"'+(goal?.path==='from'&&goal.from===Number(x.number)?' selected':'')+'>From '+Number(x.number)+'. '+esc(x.englishName)+', onwards</option>').join('')+'</select></label>'+button('save-goal',goal?'Save goal':'Set my goal','','primary')+'</div>';
  function renderToday(){
    const host=$('#s2-today-panel');if(!host)return;
    const data=state(),work=todayWork(data),goal=data.goal,plan=data.plan,reading=plan?planNumbers(data):null;
    const left=reading?Math.max(0,reading.to-reading.done):0,open=[...host.querySelectorAll('details')].map(d=>d.open);
    const card=(title,text,action)=>'<article class="s2-task"><div><b>'+title+'</b><small>'+text+'</small></div>'+action+'</article>';
    const waiting=goal&&!work.ready;
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">TODAY</span><h3>Your Quran for today</h3></div><span class="s2-count"><svg class="ui-icon" aria-hidden="true"><use href="#i-sun"/></svg> '+streak(data)+' day streak</span></div>'+
      (!goal?'<article class="s2-current"><h4>Set a memorisation goal</h4><p class="s2-status">A few ayahs a day is enough to begin.</p>'+goalForm()+'</article>':'')+
      (goal?card('Memorise',todayProblem||(waiting?'Choosing your ayahs…':!work.items.length?'Nothing new left from your starting point.':work.fresh.length?work.fresh.length+' new: '+work.fresh.map(label).join(', '):'Done for today ✓'),''):'')+
      card('Revise',work.due.length?work.due.length+' ayah'+(work.due.length===1?'':'s')+' due':'Nothing due now ✓','')+
      card('Read',!plan?'No reading plan yet':reading.done>=PAGES?'Khatmah complete ✓':left?'Pages '+(reading.done+1)+(reading.to>reading.done+1?'–'+reading.to:''):'Done for today ✓',!plan?button('go-plan','Start a plan'):left?button('read-today','Read now'):'')+
      (work.due.length||work.fresh.length?button('start-today','Start','','primary s2-start'):'')+
      (todayProblem?button('retry-today','Try again'):'')+
      (goal?'<details class="s2-more"'+(open[0]?' open':'')+'><summary>Change my goal</summary>'+goalForm(goal)+'</details>':'')+
      '<details class="s2-more"'+(open[goal?1:0]?' open':'')+'><summary>Daily reminder'+(data.reminder?.on?' · '+esc(data.reminder.time):'')+'</summary><div class="s2-goal"><label>Remind me at<input id="s2-remind-time" type="time" value="'+esc(data.reminder?.time||'06:00')+'"></label>'+button('remind-on','Turn on','','primary')+(data.reminder?.on?button('remind-off','Turn off'):'')+'</div><p id="s2-remind-status" class="s2-status" role="status">'+(window.Capacitor?.Plugins?.LocalNotifications?'':'Reminders work in the Android app, not on the website.')+'</p></details>';
  }
  async function setReminder(on){
    const time=$('#s2-remind-time')?.value||'06:00',plugin=window.Capacitor?.Plugins?.LocalNotifications;
    const say=text=>{const el=$('#s2-remind-status');if(el)el.textContent=text};
    if(!plugin){say('Reminders work in the Android app, not on the website.');return}
    try{
      await plugin.cancel({notifications:[{id:7301}]});
      if(on){
        let permission=await plugin.checkPermissions();
        if(permission.display!=='granted')permission=await plugin.requestPermissions();
        if(permission.display!=='granted')throw new Error('Allow notifications for this app, then try again.');
        const [hour,minute]=time.split(':').map(Number);
        await plugin.schedule({notifications:[{id:7301,title:'Time for your Quran',body:'Your memorisation and revision for today are waiting.',schedule:{on:{hour,minute},allowWhileIdle:true}}]});
      }
      const data=state();data.reminder={on,time};write(data);renderToday();
      say(on?'Reminder set. Your phone may deliver it a few minutes late.':'Reminder turned off.');
    }catch(error){say('Could not set the reminder: '+error.message)}
  }
  /* ---------- Practice, one step at a time ---------- */
  const STEPS={listen:['Listen','Listen carefully and follow the words.'],repeat:['Repeat','Say it with the reciter until it feels familiar.'],hide:['Hide','Fill in the hidden words. Tap one if you are stuck.'],recite:['Recite','Recite the whole ayah from memory, then check yourself.'],rate:['Rate','Did you recite it correctly?']};
  function startLesson(list){
    if(!list.length)return;
    AyahPlayer.stop();dropRecording();
    lesson={queue:list,index:0,step:0};revealed=false;shown.clear();showLesson(true);renderLesson();window.scrollTo(0,0);
  }
  function endLesson(tab){
    AyahPlayer.stop();dropRecording();lesson=null;showLesson(false);openTab(tab||'today');
  }
  function showLesson(on){
    $('#s2-lesson')?.classList.toggle('hidden',!on);
    $('#stage2-view')?.classList.toggle('s2-in-lesson',on);
  }
  // Ayahs already in the list are revision, so they skip straight to testing.
  const stepsFor=a=>getItem(a.surah,a.ayah,a.textEdition)?['hide','recite','rate']:['listen','repeat','hide','recite','rate'];
  function renderLesson(){
    const host=$('#s2-lesson');if(!host||!lesson)return;
    const a=lesson.queue[lesson.index];
    if(!a){host.innerHTML='<div class="s2-current"><h4>Well done. You finished '+lesson.queue.length+' ayah'+(lesson.queue.length===1?'':'s')+'.</h4><div class="s2-actions">'+button('lesson-close','Back to Today','id="s2-lesson-close"','primary')+'</div></div>';return}
    const steps=lesson.steps||(lesson.steps=stepsFor(a)),name=steps[lesson.step],[title,help]=STEPS[name];
    const text=name==='hide'?practiceText(a,true):name==='recite'?practiceText(a,true,'all'):esc(a.arabic);
    const play=(n,word)=>button('lesson-play',word,'data-times="'+n+'"','primary');
    let tools='';
    if(name==='listen')tools=play(1,'▶ Listen');
    if(name==='repeat')tools=play(times||3,'▶ Play '+(times||3)+' times')+button('repeat-off','■ Stop');
    if(name==='hide')tools='<select id="s2-hide-mode" aria-label="How to hide the ayah"><option value="some"'+(hideMode==='some'?' selected':'')+'>Hide some words</option><option value="letters"'+(hideMode==='letters'?' selected':'')+'>Show first letters only</option><option value="all"'+(hideMode==='all'?' selected':'')+'>Hide all words</option></select>';
    if(name==='recite')tools=button('reveal',revealed?'Hide words':'Reveal answer');
    host.innerHTML='<div class="s2-lesson-head">'+button('lesson-close','✕ Close','id="s2-lesson-close"')+'<span class="s2-count">'+(lesson.index+1)+' of '+lesson.queue.length+'</span></div>'+
      '<div class="s2-steps" aria-label="Step '+(lesson.step+1)+' of '+steps.length+'">'+steps.map((x,i)=>'<span class="'+(i<lesson.step?'done':i===lesson.step?'now':'')+'">'+STEPS[x][0]+'</span>').join('')+'</div>'+
      '<article class="s2-current"><div class="s2-reference">'+label(a)+'</div><h4>'+title+'</h4><p class="s2-status">'+help+'</p><p class="s2-arabic" dir="rtl" lang="ar">'+text+'</p>'+(a.english&&(name==='listen'||name==='repeat')?'<p class="s2-meaning">'+esc(a.english)+'</p>':'')+
      (tools?'<div class="s2-actions">'+tools+'</div><span id="s2-repeat-status" class="s2-repeat-status" aria-live="polite"></span>':'')+
      (name==='recite'?recordRow(a,button):'')+'</article>'+
      '<div class="s2-lesson-nav">'+(name==='rate'?button('again','Review again')+button('memorised','I memorised it','','primary'):(lesson.step?button('lesson-back','Back'):'<span></span>')+button('lesson-next','Next','','primary'))+'</div>';
  }
  function moveStep(by){
    AyahPlayer.stop();stopRecording();
    lesson.step=Math.max(0,lesson.step+by);revealed=false;shown.clear();renderLesson();
  }
  function rate(good){
    const current=lesson.queue[lesson.index];let data=state();
    if(!data.hifz.some(x=>x.key===key(current.surah,current.ayah,current.textEdition)))data.hifz.unshift({key:key(current.surah,current.ayah,current.textEdition),surah:current.surah,ayah:current.ayah,textEdition:current.textEdition,arabic:current.arabic,english:current.english||'',status:'learning',stage:0,dueAt:Date.now(),createdAt:Date.now()});
    const item=data.hifz.find(x=>x.key===key(current.surah,current.ayah,current.textEdition));
    if(!good){item.status='review';item.stage=0;item.dueAt=Date.now()}
    else{item.status='memorised';item.stage=Math.min(5,Number(item.stage||0)+1);const days=[1,3,7,14,30][Math.max(0,item.stage-1)];item.dueAt=Date.now()+days*86400000;item.lastReviewed=Date.now()}
    touch(data);write(data);
    AyahPlayer.stop();dropRecording();lesson.index++;lesson.step=0;lesson.steps=null;revealed=false;shown.clear();renderLesson();window.scrollTo(0,0);
  }
  function renderReview(){
    const host=$('#s2-review-panel');if(!host)return;
    const items=state().hifz.slice().sort((a,b)=>a.dueAt-b.dueAt),due=items.filter(x=>x.dueAt<=Date.now()),later=items.filter(x=>x.dueAt>Date.now());
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">MURAJAAH · SPACED REVISION</span><h3>Your Muraja’ah queue</h3><p>Review ayahs when they are due. Each successful review moves the next reminder further out.</p></div><span class="s2-count">'+due.length+' due</span></div>'+(due.length?'<button type="button" class="primary" data-s2-action="start-session">Start review session ('+due.length+')</button><h4>Due now</h4>'+due.map(row).join(''):'<div class="s2-empty">Nothing is due right now. Keep memorising and your next reviews will appear here.</div>')+(later.length?'<h4 class="s2-later-heading">Coming up</h4>'+later.map(row).join(''):'')+'<p class="s2-note">Review intervals: 1, 3, 7, 14 and 30 days. Mark an ayah memorised after practising it to schedule its next review.</p>';
  }
  function planNumbers(data){
    const plan=data.plan,before=Number(plan.startPage||1)-1,logged=Object.values(data.logs||{}).reduce((n,v)=>n+Number(v||0),0),done=Math.min(PAGES,before+logged),todayCount=Number(data.logs?.[today()]||0);
    const start=new Date(plan.startedAt);start.setHours(0,0,0,0);const now=new Date();now.setHours(0,0,0,0);
    const elapsed=Math.max(0,Math.round((now-start)/86400000)),daysLeft=Math.max(1,plan.days-elapsed);
    // Today's portion is worked out from where you stood this morning, so it does not move as you log.
    const morning=done-todayCount,target=Math.ceil((PAGES-morning)/daysLeft);
    // On track means anywhere between yesterday's share and today's.
    const due=d=>Math.min(PAGES,before+Math.ceil((PAGES-before)*Math.min(d,plan.days)/plan.days));
    const gap=done>due(elapsed+1)?done-due(elapsed+1):Math.min(0,done-due(elapsed));
    return {done,todayCount,daysLeft:Math.max(0,plan.days-elapsed),target,gap,morning,from:Math.min(PAGES,morning+1),to:Math.min(PAGES,morning+target)};
  }
  function renderPlan(){
    const host=$('#s2-plan-panel');if(!host)return;
    const data=state(),plan=data.plan;
    if(!plan){host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">READING PLANS</span><h3>Start a Khatmah plan</h3><p>Choose how long you want to take. You can continue from the page you have already reached.</p></div></div><div class="s2-plan-create"><label>Complete the Quran in<select id="s2-plan-days"><option value="7">7 days</option><option value="15">15 days</option><option value="30" selected>30 days</option><option value="60">60 days</option><option value="90">90 days</option><option value="180">6 months</option><option value="365">1 year</option></select></label><label>Start from page<input id="s2-start-page" type="number" min="1" max="604" value="1"></label><button type="button" class="primary" data-s2-action="start-plan">Start reading plan</button></div><p class="s2-status" aria-live="polite"></p><p class="s2-note">The plan uses the 604-page Madinah Mushaf as its reference. Your daily target is balanced across the selected number of days.</p>';return}
    const n=planNumbers(data),percent=n.done/PAGES*100,finished=n.done>=PAGES,left=Math.max(0,n.to-n.done),gap=n.gap;
    const week=Array.from({length:7},(_,i)=>{const day=new Date();day.setDate(day.getDate()-6+i);return '<div><b>'+Number(data.logs?.[dateKey(day)]||0)+'</b><span>'+day.toLocaleDateString(undefined,{weekday:'short'})+'</span></div>'}).join('');
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">YOUR KHATMAH</span><h3>'+plan.days+'-day Quran reading plan</h3><p>Started '+new Date(plan.startedAt).toLocaleDateString()+' · '+n.daysLeft+' days remaining · '+(finished?'Completed':gap>0?gap+' pages ahead':gap<0?-gap+' pages behind':'On track')+'</p></div><span class="s2-count">'+'<svg class="ui-icon" aria-hidden="true"><use href="#i-sun"/></svg> '+streak(data)+'</span></div><div class="s2-progress"><span style="width:'+percent+'%"></span></div><div class="s2-plan-stats"><div><b>'+n.done+'</b><span>of 604 pages ('+Math.floor(percent)+'%)</span></div><div><b>'+(finished?0:n.target)+'</b><span>pages daily target</span></div><div><b>'+n.todayCount+'</b><span>pages logged today</span></div></div>'+
      (finished?'<div class="s2-current"><h4>Khatmah complete. May Allah accept it from you.</h4></div>':'<div class="s2-current"><div class="s2-reference">TODAY’S READING</div><h4>'+(left?'Pages '+(n.done+1)+(n.to>n.done+1?'–'+n.to:''):'Done for today ✓')+'</h4><div class="s2-actions">'+(left?'<button type="button" class="primary" data-s2-action="read-today">Read now</button><button type="button" class="secondary" data-s2-action="finish-today">Mark today done</button>':'')+'</div></div>'+
      '<div class="s2-plan-log"><label for="s2-pages-read">Or enter the pages you read</label><input id="s2-pages-read" type="number" min="1" max="604" step="1" value="'+Math.max(1,left||n.target)+'"><button type="button" class="secondary" data-s2-action="log-pages">Log pages</button></div>')+
      '<p class="s2-status" aria-live="polite">Your progress stays on this device.</p><h4>Last 7 days</h4><div class="s2-week">'+week+'</div><div class="s2-actions">'+(n.todayCount?'<button type="button" class="secondary" data-s2-action="undo-today">Undo today’s pages</button>':'')+'<button type="button" class="secondary" data-s2-action="reset-plan">Reset plan</button></div>';
  }
  function render(){renderToday();renderHifz();renderReview();renderPlan()}
  function openTab(tab){
    ensureView();
    ['today','hifz','review','plan'].forEach(name=>{$('#s2-'+name+'-panel')?.classList.toggle('hidden',name!==tab);document.querySelector('[data-s2-tab="'+name+'"]')?.setAttribute('aria-pressed',String(name===tab))});
    render();
    if(tab==='today'&&surahCatalog.length)loadToday();
  }
  function openReader(surah,ayah){
    const button=document.createElement('button');button.type='button';button.hidden=true;button.dataset.surah=String(surah);button.dataset.ayah=String(ayah);document.body.append(button);button.click();button.remove();
  }
  async function onClick(event){
    const tab=event.target.closest('[data-s2-tab]');if(tab){openTab(tab.dataset.s2Tab);return}
    const control=event.target.closest('[data-s2-action]');if(!control)return;
    const action=control.dataset.s2Action,data=state(),current=lesson?lesson.queue[lesson.index]:practiceAyah();
    if(action==='record'&&current){if(recording())stopRecording();else await startRecording(key(current.surah,current.ayah,current.textEdition));return}
    if(action==='play-mine'){stopRecording();AyahPlayer.stop();mine.audio.src=mine.url;mine.audio.play().catch(()=>{});return}
    if(action==='play-reciter'&&current){mine.audio.pause();AyahPlayer.play([{surah:current.surah,ayah:current.ayah}],{times:1,textEdition:current.textEdition,onStatus:playStatus});return}
    if(action.startsWith('repeat-')||action==='play-range'){stopRecording();mine.audio.pause()}
    if(action==='show-word'){shown.add(Number(control.dataset.word));rerender();return}
    if(action==='save-goal'){
      const box=control.closest('.s2-goal'),from=box.querySelector('#s2-goal-from').value;
      data.goal={per:Number(box.querySelector('#s2-goal-per').value)||3,path:from==='amma'?'amma':'from',from:from==='amma'?114:Number(from)};
      delete data.today;write(data);control.closest('details')?.removeAttribute('open');renderToday();loadToday();return}
    if(action==='retry-today'){loadToday();renderToday();return}
    if(action==='go-plan'){openTab('plan');return}
    if(action==='remind-on'||action==='remind-off'){await setReminder(action==='remind-on');return}
    if(action==='start-today'){const work=todayWork(data);startLesson([...work.due,...work.fresh]);return}
    if(action==='practise-selected'&&current){startLesson([current]);return}
    if(action==='lesson-close'){endLesson();return}
    if(action==='lesson-next'){moveStep(1);return}
    if(action==='lesson-back'){moveStep(-1);return}
    if(action==='lesson-play'){const a=lesson.queue[lesson.index];mine.audio.pause();AyahPlayer.play([{surah:a.surah,ayah:a.ayah}],{times:Number(control.dataset.times)||1,textEdition:a.textEdition,onStatus:playStatus});return}
    if(action==='remove'){if(!await QuranAsk('Remove this ayah from your Hifz list?','','Remove'))return;data.hifz=data.hifz.filter(x=>x.key!==control.dataset.key);write(data);render();return}
    if(action==='add-range'){addRange();return}
    if(action==='start-session'){startLesson(data.hifz.filter(x=>x.dueAt<=Date.now()).sort((a,b)=>a.dueAt-b.dueAt));return}
    if(action==='add-current'&&current){
      if(!getItem(current.surah,current.ayah,current.textEdition)){data.hifz.unshift({key:key(current.surah,current.ayah,current.textEdition),surah:current.surah,ayah:current.ayah,textEdition:current.textEdition,arabic:current.arabic,status:'learning',stage:0,dueAt:Date.now(),createdAt:Date.now(),english:current.english||''});touch(data);write(data)}
      render();return;
    }
    if(action==='repeat-ayah'||action==='repeat-surah'||action==='play-range'||action==='repeat-off'){
      const mode=action==='repeat-ayah'?'ayah':action==='repeat-surah'?'surah':'off';document.dispatchEvent(new CustomEvent('quran:repeat-mode',{detail:{mode}}));
      if(action==='repeat-off'){AyahPlayer.stop();playStatus('Stopped.');return}
      if(!current)return;
      let from=current.ayah,to=current.ayah;
      if(action==='repeat-surah'){from=1;to=ayahCount()}
      if(action==='play-range'){from=Number($('#s2-ayah-select')?.value)||current.ayah;to=Math.max(from,Number($('#s2-ayah-to')?.value)||from)}
      AyahPlayer.play(Array.from({length:to-from+1},(_,i)=>({surah:current.surah,ayah:from+i})),{times,textEdition:current.textEdition,onStatus:playStatus});return}
    if(action==='reveal'){revealed=!revealed;shown.clear();rerender();return}
    if((action==='memorised'||action==='again')&&lesson){rate(action==='memorised');return}
    if(action==='open-review'){const item=data.hifz.find(x=>x.key===control.dataset.key);if(item)startLesson([item]);return}
    if(action==='start-plan'){
      const days=Number($('#s2-plan-days')?.value||30),startPage=Number($('#s2-start-page')?.value||1);
      if(!Number.isSafeInteger(startPage)||startPage<1||startPage>PAGES){hostStatus('Start page must be from 1 to 604.');return}
      data.plan={days,startPage,startedAt:Date.now()};data.logs={};write(data);renderPlan();return;
    }
    if(action==='log-pages'||action==='finish-today'){
      const n=planNumbers(data),remaining=PAGES-n.done,amount=action==='finish-today'?n.to-n.done:Number($('#s2-pages-read')?.value);
      if(!Number.isSafeInteger(amount)||amount<1||amount>remaining){hostStatus('Enter a whole number from 1 to '+remaining+' remaining pages.');return}
      data.logs=data.logs||{};data.logs[today()]=Number(data.logs[today()]||0)+amount;touch(data);write(data);renderPlan();renderToday();return;
    }
    if(action==='read-today'){readPage(planNumbers(data).done+1);return}
    if(action==='undo-today'){delete data.logs[today()];write(data);renderPlan();return}
    if(action==='reset-plan'){if(!await QuranAsk('Reset your reading plan?','Its progress will be cleared too.','Reset'))return;data.plan=null;data.logs={};write(data);renderPlan()}
  }
  async function addRange(){
    const from=Number($('#s2-ayah-select')?.value),to=Number($('#s2-ayah-to')?.value),surah=selectionSurah;
    if(!from||!to||to<from)return;
    try{
      const reciter=(()=>{try{return JSON.parse(localStorage.getItem('quranStudioProfile')||'{}').reciter||'abu-bakr-shatri'}catch(_){return 'abu-bakr-shatri'}})();
      const list=await window.QuranData.verses(surah,reciter),data=state(),e=edition();
      list.filter(x=>Number(x.numberInSurah)>=from&&Number(x.numberInSurah)<=to).forEach(x=>{const id=key(surah,x.numberInSurah,e);if(!data.hifz.some(y=>y.key===id))data.hifz.push({key:id,surah,ayah:Number(x.numberInSurah),textEdition:e,arabic:String(x.arabic||''),english:String(x.english||''),status:'learning',stage:0,dueAt:Date.now(),createdAt:Date.now()})});
      touch(data);write(data);render();
    }catch(error){const host=$('#s2-hifz-panel');host?.insertAdjacentHTML('afterbegin','<p class="s2-status" role="status">Could not add those ayahs. Check your connection and try again.</p>')}
  }
  async function readPage(page){
    hostStatus('Opening page '+page+'…');
    try{
      const response=await fetch('https://api.alquran.cloud/v1/page/'+page+'/quran-uthmani',{cache:'force-cache',signal:AbortSignal.timeout?.(12000)});
      const first=(await response.json()).data.ayahs[0];
      openReader(first.surah.number,first.numberInSurah);
    }catch(error){hostStatus('Could not open page '+page+'. Check your connection, or open it from the Quran tab.')}
  }
  function playStatus(message){const el=$('#s2-repeat-status');if(el)el.textContent=message}
  function hostStatus(message){const el=$('#s2-plan-panel .s2-status')||$('#s2-today-panel .s2-status');if(el)el.textContent=message}
  async function onChange(event){
    if(event.target.id==='s2-surah-select'||event.target.id==='s2-ayah-select')AyahPlayer.stop();
    if(event.target.id==='s2-hide-mode'){hideMode=event.target.value;shown.clear();rerender();return}
    if(/^s2-(goal|remind)/.test(event.target.id))return;
    if(event.target.id==='s2-ayah-to')return;
    if(event.target.id==='s2-times'){times=Number(event.target.value);return}
    if(event.target.id==='s2-surah-select'){
      selectionSurah=Number(event.target.value)||1;selectionVerses=[];selectedAyah=null;
      await loadSelectedAyah(1);return;
    }
    if(event.target.id==='s2-ayah-select'){await loadSelectedAyah(Number(event.target.value));}
  }
  document.addEventListener('quran:opened',event=>{if($('#stage2-view')){selectedAyah=null;const detail=event.detail||{};if(detail.surah&&detail.ayah){selectionSurah=Number(detail.surah);const select=$('#s2-surah-select');if(select)select.value=String(selectionSurah);selectionVerses=[];loadedSelectionSurah=0;loadSelectedAyah(Number(detail.ayah));}else renderHifz();}});
  document.addEventListener('viewchange',event=>{if(event.detail==='stage2'){ensureView();render()}else if(lesson){AyahPlayer.stop();lesson=null;showLesson(false)}});
  document.addEventListener('quran:profile-updated',()=>{if($('#stage2-view'))render()});
  document.addEventListener('click',event=>{const button=event.target.closest('[data-go="stage2"]');if(button){ensureView();document.querySelectorAll('.main > section[id$="-view"]').forEach(section=>section.classList.add('hidden'));$('#editor-view')?.classList.add('hidden');$('#stage2-view').classList.remove('hidden');document.body.dataset.view='stage2';$('#page-title').textContent='Hifz & Reading Plans';lesson=null;showLesson(false);openTab('today')}});
  ensureView();
  setupAyahSelector().then(()=>{if(document.body.dataset.view==='stage2')loadToday()});
})();
