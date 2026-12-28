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
    section.innerHTML='<div class="s2-tabs" role="tablist"><button type="button" data-s2-tab="today" aria-pressed="true">Today</button><button type="button" data-s2-tab="hifz" aria-pressed="false">Hifz</button><button type="button" data-s2-tab="review" aria-pressed="false">Muraja’ah</button><button type="button" data-s2-tab="plan" aria-pressed="false">Reading plan</button><button type="button" data-s2-tab="progress" aria-pressed="false">Progress</button></div><div id="s2-today-panel" class="s2-panel"></div><div id="s2-hifz-panel" class="s2-panel hidden"></div><div id="s2-review-panel" class="s2-panel hidden"></div><div id="s2-plan-panel" class="s2-panel hidden"></div><div id="s2-progress-panel" class="s2-panel hidden"></div><div id="s2-lesson" class="s2-panel hidden"></div><p class="s2-note">Your memorisation records and reading plan are saved on this device.</p>';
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
  const DAY=86400000,WEEK=7*DAY;
  const JUZ=[[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
  const byPlace=(a,b)=>a.surah-b.surah||a.ayah-b.ayah;
  const reviewedToday=x=>!!x.lastReviewed&&dateKey(new Date(x.lastReviewed))===today();
  // Recent lessons (memorised in the last week) are revised every day. Older ones come back when due.
  const isRecent=x=>x.status==='memorised'&&Date.now()-(x.memorisedAt||0)<WEEK;
  function revision(data){
    const recent=data.hifz.filter(x=>isRecent(x)&&!reviewedToday(x)).sort(byPlace);
    const older=data.hifz.filter(x=>!isRecent(x)&&x.dueAt<=Date.now()).sort((a,b)=>a.dueAt-b.dueAt);
    return {recent,older,all:[...recent,...older]};
  }
  const settings=data=>({times:3,pause:true,...data.settings});
  const strip=word=>String(word).normalize('NFD').replace(/[\p{M}\u0640]/gu,'').replace(/[^\p{L}]/gu,'');
  const wordsOf=text=>String(text||'').split(/\s+/).filter(Boolean);
  const marked=(text,marks)=>wordsOf(text).map((w,i)=>marks.has(i)?'<span class="s2-mistake">'+esc(w)+'</span>':esc(w)).join(' ');
  const mistakesOf=a=>new Set(getItem(a.surah,a.ayah,a.textEdition)?.mistakes||[]);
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
  function practiceText(current,practice,mode=hideMode,marks=new Set()){
    if(!practice||revealed)return marked(current.arabic,marks);
    const words=current.arabic.split(/\s+/).filter(Boolean);
    return words.map((w,i)=>{
      const hidden=mode!=='some'||i%3===1||i===words.length-1;
      if(!hidden||shown.has(i))return marks.has(i)?'<span class="s2-mistake">'+esc(w)+'</span>':esc(w);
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
    const again=revision(data);
    return {ready,items,fresh,recent:again.recent,older:again.older,due:again.all};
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
      (goal?card('New lesson',todayProblem||(waiting?'Choosing your ayahs…':!work.items.length?'Nothing new left from your starting point.':work.fresh.length?work.fresh.length+' new: '+work.fresh.map(label).join(', '):'Done for today ✓'),''):'')+
      card('Recent lessons',work.recent.length?work.recent.length+' from the last 7 days':'Nothing to repeat now ✓','')+
      card('Older revision',work.older.length?work.older.length+' due':'Nothing due now ✓','')+
      card('Read',plan&&plan.startedAt>Date.now()+DAY/2?'Your Khatmah begins on '+new Date(plan.startedAt).toLocaleDateString():!plan?'No reading plan yet':reading.done>=PAGES?'Khatmah complete ✓':left?'Pages '+(reading.done+1)+(reading.to>reading.done+1?'–'+reading.to:''):'Done for today ✓',!plan?button('go-plan','Start a plan'):left&&plan.startedAt<=Date.now()+DAY/2?button('read-today','Read now'):'')+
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
  const STEPS={listen:['Listen','Listen carefully and follow the words.'],repeat:['Repeat','Say it with the reciter until it feels familiar.'],hide:['Hide','Fill in the hidden words. Tap one if you are stuck.'],recite:['Recite','Recite the whole ayah from memory, then check yourself.'],rate:['Rate','Tap any word you got wrong, then choose how it went.']};
  function startLesson(list){
    if(!list.length)return;
    AyahPlayer.stop();dropRecording();
    lesson={queue:list,index:0,step:0,level:0};revealed=false;shown.clear();showLesson(true);renderLesson();window.scrollTo(0,0);
  }
  function endLesson(tab){
    AyahPlayer.stop();dropRecording();const from=lesson?.quiz?'review':'today';lesson=null;showLesson(false);openTab(tab||from);
  }
  function showLesson(on){
    $('#s2-lesson')?.classList.toggle('hidden',!on);
    $('#stage2-view')?.classList.toggle('s2-in-lesson',on);
  }
  // Ayahs already in the list are revision, so they skip straight to testing.
  const stepsFor=a=>getItem(a.surah,a.ayah,a.textEdition)?['hide','recite','rate']:['listen','repeat','hide','recite','rate'];
  function renderLesson(){
    const host=$('#s2-lesson');if(!host||!lesson)return;
    if(lesson.quiz){renderQuiz(host);return}
    const a=lesson.queue[lesson.index];
    if(!a){host.innerHTML='<div class="s2-current"><h4>Well done. You finished '+lesson.queue.length+' ayah'+(lesson.queue.length===1?'':'s')+'.</h4><div class="s2-actions">'+button('lesson-close','Back to Today','id="s2-lesson-close"','primary')+'</div></div>';return}
    const steps=lesson.steps||(lesson.steps=stepsFor(a)),name=steps[lesson.step],[title,help]=STEPS[name],set=settings(state()),marks=lesson.marks||(lesson.marks=mistakesOf(a));
    let text=marked(a.arabic,marks);
    if(name==='hide')text=practiceText(a,true,lesson.level?'letters':'some',marks);
    if(name==='recite')text=practiceText(a,true,'all',marks);
    if(name==='rate')text=wordsOf(a.arabic).map((w,i)=>'<button type="button" class="s2-word'+(marks.has(i)?' s2-mistake':'')+'" data-s2-action="mark-word" data-word="'+i+'" aria-pressed="'+marks.has(i)+'">'+esc(w)+'</button>').join(' ');
    let tools='';
    if(name==='listen')tools=button('lesson-play','▶ Listen','data-times="1"','primary');
    if(name==='repeat')tools=button('lesson-play','▶ Play '+set.times+' times','data-times="'+set.times+'"','primary')+button('repeat-off','■ Stop')+'<label class="s2-times">Times <select id="s2-lesson-times">'+[3,5,7,10].map(n=>'<option'+(n===set.times?' selected':'')+'>'+n+'</option>').join('')+'</select></label><label class="s2-check"><input type="checkbox" id="s2-lesson-pause"'+(set.pause?' checked':'')+'> Pause after each time so I can recite</label>';
    if(name==='recite')tools=button('reveal',revealed?'Hide words':'Reveal answer');
    const nav=name==='rate'?'<div class="s2-rate">'+button('rate-forgot','Forgot')+button('rate-hard','Hard')+button('rate-easy','Easy','','primary')+'</div>'
      :'<div class="s2-lesson-nav">'+(lesson.step||lesson.level?button('lesson-back','Back'):'<span></span>')+button('lesson-next','Next','','primary')+'</div>';
    host.innerHTML='<div class="s2-lesson-head">'+button('lesson-close','✕ Close','id="s2-lesson-close"')+'<span class="s2-count">'+(lesson.index+1)+' of '+lesson.queue.length+'</span></div>'+
      '<div class="s2-steps" aria-label="Step '+(lesson.step+1)+' of '+steps.length+'">'+steps.map((x,i)=>'<span class="'+(i<lesson.step?'done':i===lesson.step?'now':'')+'">'+STEPS[x][0]+'</span>').join('')+'</div>'+
      '<article class="s2-current"><div class="s2-reference">'+label(a)+'</div><h4>'+title+(name==='hide'?' · round '+(lesson.level+1)+' of 2':'')+'</h4><p class="s2-status">'+(name==='hide'&&lesson.level?'Now only the first letter of each word is left.':help)+'</p><p class="s2-arabic" dir="rtl" lang="ar">'+text+'</p>'+(a.english&&(name==='listen'||name==='repeat')?'<p class="s2-meaning">'+esc(a.english)+'</p>':'')+
      (tools?'<div class="s2-actions">'+tools+'</div><span id="s2-repeat-status" class="s2-repeat-status" aria-live="polite"></span>':'')+
      (name==='recite'?recordRow(a,button):'')+'</article>'+nav;
  }
  function moveStep(by){
    AyahPlayer.stop();stopRecording();revealed=false;shown.clear();
    const name=lesson.steps[lesson.step];
    // The hiding step has two rounds: some words, then only first letters.
    if(name==='hide'&&by>0&&!lesson.level)lesson.level=1;
    else if(name==='hide'&&by<0&&lesson.level)lesson.level=0;
    else{lesson.step=Math.max(0,lesson.step+by);lesson.level=by<0&&lesson.steps[lesson.step]==='hide'?1:0}
    renderLesson();
  }
  function rate(how){
    const current=lesson.queue[lesson.index];let data=state();
    const fresh=!data.hifz.some(x=>x.key===key(current.surah,current.ayah,current.textEdition));
    if(fresh)data.hifz.unshift({key:key(current.surah,current.ayah,current.textEdition),surah:current.surah,ayah:current.ayah,textEdition:current.textEdition,arabic:current.arabic,english:current.english||'',status:'learning',stage:0,dueAt:Date.now(),createdAt:Date.now()});
    const item=data.hifz.find(x=>x.key===key(current.surah,current.ayah,current.textEdition));
    const first=!item.memorisedAt&&item.status!=='memorised';
    const stage=Number(item.stage||0);
    if(how==='forgot'){item.status='review';item.stage=0;item.dueAt=Date.now()}
    else{
      item.status='memorised';
      item.stage=how==='easy'?Math.min(5,stage+1):Math.max(1,stage-1);
      item.dueAt=Date.now()+(how==='easy'?[1,3,7,14,30][item.stage-1]:1)*DAY;
      if(first)item.memorisedAt=Date.now();
    }
    item.lastReviewed=Date.now();item.mistakes=[...(lesson.marks||[])];
    data.history=data.history||{};const log=data.history[today()]=data.history[today()]||{new:0,revised:0};
    if(first&&how!=='forgot')log.new++;else log.revised++;
    touch(data);write(data);
    AyahPlayer.stop();dropRecording();lesson.index++;lesson.step=0;lesson.level=0;lesson.steps=null;lesson.marks=null;revealed=false;shown.clear();renderLesson();window.scrollTo(0,0);
  }
  /* ---------- quiz: which ayah comes next ---------- */
  const mix=list=>list.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  async function startQuiz(){
    const host=$('#s2-lesson'),mineList=mix(state().hifz.filter(x=>x.textEdition===edition()));
    AyahPlayer.stop();dropRecording();
    const quiz=lesson={quiz:true,questions:null,index:0,score:0,picked:null,problem:''};showLesson(true);renderLesson();window.scrollTo(0,0);
    try{
      const loaded={},questions=[];
      for(const item of mineList){
        if(questions.length>=5)break;
        const list=loaded[item.surah]||(loaded[item.surah]=(await window.QuranData.verses(item.surah,reciterId())).filter(x=>Number(x.numberInSurah)>0));
        const at=list.findIndex(x=>Number(x.numberInSurah)===item.ayah);
        if(at<0||!list[at+1])continue;
        const wrong=mix(list.filter((x,i)=>i!==at&&i!==at+1)).slice(0,3);
        questions.push({item,choices:mix([list[at+1],...wrong]).map(x=>({text:String(x.arabic),right:x===list[at+1]}))});
      }
      quiz.questions=questions;
    }catch(error){quiz.problem='Could not load the quiz. Check your connection and try again.'}
    if(lesson===quiz&&host)renderLesson();
  }
  function renderQuiz(host){
    const q=lesson.questions?.[lesson.index],close=button('lesson-close','✕ Close','id="s2-lesson-close"');
    if(!q){
      const done=lesson.questions?.length;
      host.innerHTML='<div class="s2-lesson-head">'+close+'</div><div class="s2-current"><h4>'+(lesson.problem||(!lesson.questions?'Preparing your quiz…':done?'You got '+lesson.score+' of '+done+' right.':'Add a few ayahs to Hifz first. The quiz asks what comes after them.'))+'</h4>'+(done?'<div class="s2-actions">'+button('quiz','Try again','','primary')+'</div>':'')+'</div>';return}
    const answered=lesson.picked!==null;
    host.innerHTML='<div class="s2-lesson-head">'+close+'<span class="s2-count">'+(lesson.index+1)+' of '+lesson.questions.length+'</span></div><article class="s2-current"><div class="s2-reference">'+label(q.item)+'</div><h4>Which ayah comes next?</h4><p class="s2-arabic" dir="rtl" lang="ar">'+esc(q.item.arabic)+'</p></article>'+
      q.choices.map((c,i)=>'<button type="button" class="s2-choice'+(answered&&c.right?' right':answered&&lesson.picked===i?' wrong':'')+'" data-s2-action="quiz-pick" data-choice="'+i+'" dir="rtl" lang="ar">'+esc(c.text)+'</button>').join('')+
      (answered?'<p class="s2-status" role="status">'+(q.choices[lesson.picked].right?'Correct ✓':'Not this one. The right answer is highlighted.')+'</p>'+button('quiz-next','Next','','primary'):'');
  }
  // Ayahs in your own list that begin or end with the same words are easy to mix up.
  function lookAlikes(data){
    const groups=new Map();
    data.hifz.forEach(x=>{
      const w=wordsOf(x.arabic).map(strip).filter(Boolean);if(w.length<4)return;
      [['Same beginning',w.slice(0,3)],['Same ending',w.slice(-3)]].forEach(([kind,part])=>{const id=x.textEdition+kind+part.join(' ');if(!groups.has(id))groups.set(id,{kind,items:[]});groups.get(id).items.push(x)});
    });
    return [...groups.values()].filter(g=>g.items.length>1).slice(0,10);
  }
  /* ---------- progress ---------- */
  let mapMode='surah';
  const NAMES={none:'Not started',learning:'Learning',done:'Memorised',revise:'Needs revision'};
  function status(items,total){
    if(!items.size)return 'none';
    const list=[...items.values()];
    if(list.some(x=>x.status==='review'||x.dueAt<=Date.now()))return 'revise';
    return total&&list.filter(x=>x.status==='memorised').length>=total?'done':'learning';
  }
  function cells(data){
    const count=n=>Number(surahCatalog.find(x=>Number(x.number)===n)?.numberOfAyahs)||0;
    const have=new Map();data.hifz.forEach(x=>have.set(x.surah+':'+x.ayah,x));
    const pick=(keep)=>new Map([...have].filter(([,x])=>keep(x)));
    if(mapMode==='surah')return Array.from({length:114},(_,i)=>{const n=i+1;return {n,surah:n,state:status(pick(x=>x.surah===n),count(n)),name:surahName(n)}});
    const at=(s,a)=>s*1000+a;
    return JUZ.map(([s,a],i)=>{
      const next=JUZ[i+1]||[115,1];let total=0;
      for(let n=s;n<=Math.min(114,next[0]);n++){const from=n===s?a:1,to=n===next[0]?next[1]-1:count(n);total+=Math.max(0,to-from+1)}
      return {n:i+1,surah:s,ayah:a,state:status(pick(x=>at(x.surah,x.ayah)>=at(s,a)&&at(x.surah,x.ayah)<at(next[0],next[1])),total),name:'Juz '+(i+1)};
    });
  }
  function weekTotals(data){
    let days=0,fresh=0,revised=0,pages=0;
    for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);const k=dateKey(d);if(data.activity?.[k])days++;fresh+=Number(data.history?.[k]?.new||0);revised+=Number(data.history?.[k]?.revised||0);pages+=Number(data.logs?.[k]||0)}
    return {days,fresh,revised,pages};
  }
  function renderProgress(){
    const host=$('#s2-progress-panel');if(!host)return;
    const data=state(),w=weekTotals(data),khatmahs=data.khatmahs||[];
    const tile=(n,text)=>'<div><b>'+n+'</b><span>'+text+'</span></div>';
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">LAST 7 DAYS</span><h3>Your week</h3></div><span class="s2-count"><svg class="ui-icon" aria-hidden="true"><use href="#i-sun"/></svg> '+streak(data)+' day streak</span></div>'+
      '<div class="s2-week-grid">'+tile(w.days,'active days')+tile(w.fresh,'new ayahs')+tile(w.revised,'revisions')+tile(w.pages,'pages read')+'</div>'+
      '<h4>Memorisation map</h4><div class="s2-actions">'+button('map-surah','Surahs','aria-pressed="'+(mapMode==='surah')+'"')+button('map-juz','Juz','aria-pressed="'+(mapMode==='juz')+'"')+'</div>'+
      '<div class="s2-legend">'+Object.entries(NAMES).map(([k,v])=>'<span><i class="'+k+'"></i>'+v+'</span>').join('')+'</div>'+
      '<div class="s2-map">'+cells(data).map(c=>'<button type="button" class="'+c.state+'" data-s2-action="map-open" data-map-surah="'+c.surah+'" data-map-ayah="'+(c.ayah||1)+'" aria-label="'+esc(c.name)+': '+NAMES[c.state]+'">'+c.n+'</button>').join('')+'</div>'+
      (khatmahs.length?'<h4>Completed Khatmahs</h4>'+khatmahs.slice().reverse().map(k=>'<p class="s2-status">'+new Date(k.startedAt).toLocaleDateString()+' to '+new Date(k.finishedAt).toLocaleDateString()+'</p>').join(''):'')+
      '<div class="s2-actions">'+button('share-progress','Share my progress','','primary')+'</div><p id="s2-share-status" class="s2-status" role="status">Send a short summary to a teacher or parent. Only what you see in the message is shared.</p>';
  }
  async function shareProgress(){
    const data=state(),w=weekTotals(data);
    const text='My Quran progress\nMemorised: '+data.hifz.filter(x=>x.status==='memorised').length+' ayahs\nThis week: '+w.days+' active days, '+w.fresh+' new, '+w.revised+' revisions, '+w.pages+' pages read\nStreak: '+streak(data)+' days';
    const say=t=>{const el=$('#s2-share-status');if(el)el.textContent=t};
    try{
      const native=window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.Share;
      if(native)await native.share({text});else if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);say('Copied. Paste it into WhatsApp or a message.')}
    }catch(error){if(!/cancel|abort/i.test(error.name+error.message))say('Could not share: '+error.message)}
  }
  function renderReview(){
    const host=$('#s2-review-panel');if(!host)return;
    const data=state(),r=revision(data),due=r.all,ids=new Set(due.map(x=>x.key)),later=data.hifz.filter(x=>!ids.has(x.key)).sort((a,b)=>a.dueAt-b.dueAt),similar=lookAlikes(data);
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">MURAJAAH · SPACED REVISION</span><h3>Your Muraja’ah queue</h3><p>Recent lessons come every day for a week. Older ones come back further apart.</p></div><span class="s2-count">'+due.length+' due</span></div>'+
      '<div class="s2-actions">'+(due.length?button('start-session','Start revision ('+due.length+')','','primary'):'')+button('quiz','Quiz: what comes next?')+'</div>'+
      (r.recent.length?'<h4>Recent lessons</h4>'+r.recent.map(row).join(''):'')+(r.older.length?'<h4>Older revision</h4>'+r.older.map(row).join(''):'')+
      (due.length?'':'<div class="s2-empty">Nothing is due right now.</div>')+
      (similar.length?'<h4>Easy to mix up</h4>'+similar.map(g=>'<article class="s2-current"><div class="s2-reference">'+g.kind.toUpperCase()+'</div>'+g.items.map(x=>'<p class="s2-meaning">'+label(x)+'</p><p class="s2-arabic" dir="rtl" lang="ar">'+esc(x.arabic)+'</p>').join('')+'</article>').join(''):'')+
      (later.length?'<h4 class="s2-later-heading">Coming up</h4>'+later.map(row).join(''):'')+'<p class="s2-note">Easy moves the next review further away (1, 3, 7, 14, 30 days). Hard brings it back tomorrow. Forgot keeps it due now.</p>';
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
  // The next first of Ramadan, using the same calendar and local adjustment as the Home date.
  function ramadanStart(){
    let format;try{format=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'numeric'});if(format.resolvedOptions().calendar!=='islamic-umalqura')return null}catch(e){return null}
    let adjust=0;try{adjust=Number(localStorage.getItem('qsHijriAdjust'))||0}catch(e){}
    const date=new Date();date.setHours(12,0,0,0);
    for(let i=0;i<400;i++,date.setDate(date.getDate()+1)){
      const shifted=new Date(date);shifted.setDate(shifted.getDate()+adjust);
      const parts=format.formatToParts(shifted),get=t=>Number(parts.find(p=>p.type===t)?.value);
      if(get('month')===9&&(i===0||get('day')===1))return {date,day:get('day')};
    }
    return null;
  }
  // Keeps one record of each finished Khatmah.
  function recordKhatmah(data){
    if(!data.plan||data.plan.recorded||planNumbers(data).done<PAGES)return;
    data.plan.recorded=true;data.khatmahs=[...(data.khatmahs||[]),{startedAt:data.plan.startedAt,finishedAt:Date.now(),days:data.plan.days}];
  }
  function renderPlan(){
    const host=$('#s2-plan-panel');if(!host)return;
    const data=state(),plan=data.plan;
    if(!plan){host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">READING PLANS</span><h3>Start a Khatmah plan</h3><p>Choose how long you want to take. You can continue from the page you have already reached.</p></div></div><div class="s2-plan-create"><label>Complete the Quran in<select id="s2-plan-days"><option value="7">7 days</option><option value="15">15 days</option><option value="30" selected>30 days</option><option value="60">60 days</option><option value="90">90 days</option><option value="180">6 months</option><option value="365">1 year</option></select></label><label>Start from page<input id="s2-start-page" type="number" min="1" max="604" value="1"></label><button type="button" class="primary" data-s2-action="start-plan">Start reading plan</button><button type="button" class="secondary" data-s2-action="ramadan-plan">Ramadan Khatmah</button></div><p class="s2-status" aria-live="polite"></p><p class="s2-note">The plan uses the 604-page Madinah Mushaf as its reference. Your daily target is balanced across the selected number of days.</p>';return}
    const n=planNumbers(data),percent=n.done/PAGES*100,finished=n.done>=PAGES,left=Math.max(0,n.to-n.done),gap=n.gap;
    const week=Array.from({length:7},(_,i)=>{const day=new Date();day.setDate(day.getDate()-6+i);return '<div><b>'+Number(data.logs?.[dateKey(day)]||0)+'</b><span>'+day.toLocaleDateString(undefined,{weekday:'short'})+'</span></div>'}).join('');
    host.innerHTML='<div class="s2-section-head"><div><span class="eyebrow">YOUR KHATMAH</span><h3>'+plan.days+'-day Quran reading plan</h3><p>'+(plan.startedAt>Date.now()+DAY/2?'Not started yet':'Started '+new Date(plan.startedAt).toLocaleDateString()+' · '+n.daysLeft+' days remaining')+' · '+(plan.startedAt>Date.now()+DAY/2?'Starts '+new Date(plan.startedAt).toLocaleDateString():finished?'Completed':gap>0?gap+' pages ahead':gap<0?-gap+' pages behind':'On track')+'</p></div><span class="s2-count">'+'<svg class="ui-icon" aria-hidden="true"><use href="#i-sun"/></svg> '+streak(data)+'</span></div>'+(gap<0&&!finished?'<div class="s2-current"><p class="s2-status">You are '+(-gap)+' pages behind. They are spread over the days left: about '+n.target+' pages a day.</p><div class="s2-actions">'+button('extend-plan','Add 7 more days')+'</div></div>':'')+'<div class="s2-progress"><span style="width:'+percent+'%"></span></div><div class="s2-plan-stats"><div><b>'+n.done+'</b><span>of 604 pages ('+Math.floor(percent)+'%)</span></div><div><b>'+(finished?0:n.target)+'</b><span>pages daily target</span></div><div><b>'+n.todayCount+'</b><span>pages logged today</span></div></div>'+
      (plan.startedAt>Date.now()+DAY/2?'<div class="s2-current"><h4>Your Khatmah begins on '+new Date(plan.startedAt).toLocaleDateString()+'</h4><p class="s2-status">The date can move by a day with the moon sighting.</p></div>':finished?'<div class="s2-current"><h4>Khatmah complete. May Allah accept it from you.</h4></div>':'<div class="s2-current"><div class="s2-reference">TODAY’S READING</div><h4>'+(left?'Pages '+(n.done+1)+(n.to>n.done+1?'–'+n.to:''):'Done for today ✓')+'</h4><div class="s2-actions">'+(left?'<button type="button" class="primary" data-s2-action="read-today">Read now</button><button type="button" class="secondary" data-s2-action="finish-today">Mark today done</button>':'')+'</div></div>'+
      '<div class="s2-plan-log"><label for="s2-pages-read">Or enter the pages you read</label><input id="s2-pages-read" type="number" min="1" max="604" step="1" value="'+Math.max(1,left||n.target)+'"><button type="button" class="secondary" data-s2-action="log-pages">Log pages</button></div>')+
      '<p class="s2-status" aria-live="polite">Your progress stays on this device.</p><h4>Last 7 days</h4><div class="s2-week">'+week+'</div><div class="s2-actions">'+(n.todayCount?'<button type="button" class="secondary" data-s2-action="undo-today">Undo today’s pages</button>':'')+'<button type="button" class="secondary" data-s2-action="reset-plan">Reset plan</button></div>';
  }
  function render(){renderToday();renderHifz();renderReview();renderPlan();renderProgress()}
  function openTab(tab){
    ensureView();
    ['today','hifz','review','plan','progress'].forEach(name=>{$('#s2-'+name+'-panel')?.classList.toggle('hidden',name!==tab);document.querySelector('[data-s2-tab="'+name+'"]')?.setAttribute('aria-pressed',String(name===tab))});
    render();
    if(tab==='today'&&surahCatalog.length)loadToday();
  }
  function openReader(surah,ayah){
    const button=document.createElement('button');button.type='button';button.hidden=true;button.dataset.surah=String(surah);button.dataset.ayah=String(ayah);document.body.append(button);button.click();button.remove();
  }
  async function onClick(event){
    const tab=event.target.closest('[data-s2-tab]');if(tab){openTab(tab.dataset.s2Tab);return}
    const control=event.target.closest('[data-s2-action]');if(!control)return;
    const action=control.dataset.s2Action,data=state(),current=lesson?lesson.queue?.[lesson.index]:practiceAyah();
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
    if(action==='lesson-play'){const a=lesson.queue[lesson.index];mine.audio.pause();const count=Number(control.dataset.times)||1;AyahPlayer.play([{surah:a.surah,ayah:a.ayah}],{times:count,gap:count>1&&settings(data).pause,textEdition:a.textEdition,onStatus:playStatus});return}
    if(action==='remove'){if(!await QuranAsk('Remove this ayah from your Hifz list?','','Remove'))return;data.hifz=data.hifz.filter(x=>x.key!==control.dataset.key);write(data);render();return}
    if(action==='add-range'){addRange();return}
    if(action==='start-session'){startLesson(revision(data).all);return}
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
    if(action.startsWith('rate-')&&lesson){rate(action.slice(5));return}
    if(action==='mark-word'){const i=Number(control.dataset.word);lesson.marks.has(i)?lesson.marks.delete(i):lesson.marks.add(i);renderLesson();return}
    if(action==='quiz'){startQuiz();return}
    if(action==='quiz-pick'){if(lesson.picked===null){lesson.picked=Number(control.dataset.choice);if(lesson.questions[lesson.index].choices[lesson.picked].right)lesson.score++;renderLesson()}return}
    if(action==='quiz-next'){lesson.index++;lesson.picked=null;renderLesson();window.scrollTo(0,0);return}
    if(action==='map-surah'||action==='map-juz'){mapMode=action.slice(4);renderProgress();return}
    if(action==='map-open'){selectionSurah=Number(control.dataset.mapSurah);selectionVerses=[];selectedAyah=null;openTab('hifz');await loadSelectedAyah(Number(control.dataset.mapAyah));window.scrollTo(0,0);return}
    if(action==='share-progress'){await shareProgress();return}
    if(action==='extend-plan'&&data.plan){const passed=Math.max(0,Math.round((Date.now()-data.plan.startedAt)/DAY));data.plan.days=Math.max(data.plan.days,passed)+7;write(data);renderPlan();return}
    if(action==='ramadan-plan'){
      const next=ramadanStart();if(!next){hostStatus('This phone cannot work out the Ramadan date. Choose 30 days instead.');return}
      data.plan={days:Math.max(1,31-next.day),startPage:Number($('#s2-start-page')?.value)||1,startedAt:next.date.getTime(),ramadan:true};data.logs={};write(data);renderPlan();return}
    if(action==='open-review'){const item=data.hifz.find(x=>x.key===control.dataset.key);if(item)startLesson([item]);return}
    if(action==='start-plan'){
      const days=Number($('#s2-plan-days')?.value||30),startPage=Number($('#s2-start-page')?.value||1);
      if(!Number.isSafeInteger(startPage)||startPage<1||startPage>PAGES){hostStatus('Start page must be from 1 to 604.');return}
      data.plan={days,startPage,startedAt:Date.now()};data.logs={};write(data);renderPlan();return;
    }
    if(action==='log-pages'||action==='finish-today'){
      const n=planNumbers(data),remaining=PAGES-n.done,amount=action==='finish-today'?n.to-n.done:Number($('#s2-pages-read')?.value);
      if(!Number.isSafeInteger(amount)||amount<1||amount>remaining){hostStatus('Enter a whole number from 1 to '+remaining+' remaining pages.');return}
      data.logs=data.logs||{};data.logs[today()]=Number(data.logs[today()]||0)+amount;recordKhatmah(data);touch(data);write(data);renderPlan();renderToday();return;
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
    if(event.target.id==='s2-lesson-times'||event.target.id==='s2-lesson-pause'){
      const data=state();data.settings=settings(data);
      if(event.target.id==='s2-lesson-times')data.settings.times=Number(event.target.value);else data.settings.pause=event.target.checked;
      AyahPlayer.stop();write(data);renderLesson();return}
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
