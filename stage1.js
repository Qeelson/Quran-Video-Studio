/* Stage 1: daily Quran experience, Juz/Saved browsing, streaks, Tasbih and Explore. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const PROFILE_KEY='quranStudioProfile', TASBIH_KEY='quranStudioTasbih', STREAK_KEY='quranStudioReadingStreak';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const profile=()=>{try{return JSON.parse(localStorage.getItem(PROFILE_KEY)||'{}')}catch(e){return {}}};
  const saveProfile=patch=>{try{localStorage.setItem(PROFILE_KEY,JSON.stringify({...profile(),...patch}))}catch(e){}};
  const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const today=()=>dateKey();
  const JUZ=[
    [1,1,1],[2,2,142],[3,2,253],[4,3,93],[5,4,24],[6,4,148],[7,5,82],[8,6,111],[9,7,88],[10,8,41],
    [11,9,93],[12,11,6],[13,12,53],[14,15,1],[15,17,1],[16,18,75],[17,21,1],[18,23,1],[19,25,21],[20,27,56],
    [21,29,46],[22,33,31],[23,36,28],[24,39,32],[25,41,47],[26,46,1],[27,51,31],[28,58,1],[29,67,1],[30,78,1]
  ];
  function addHome(){
    const home=$('#home-view'); if(!home||$('#stage1-home'))return;
    const node=document.createElement('section');node.id='stage1-home';
    node.innerHTML='<article class="s1-daily panel" id="s1-daily"><div class="s1-card-head"><span class="eyebrow">DAILY AYAH</span><span id="s1-daily-reference">Preparing…</span></div><p class="s1-daily-ar" id="s1-daily-ar" dir="rtl" lang="ar"></p><p class="s1-daily-en" id="s1-daily-en"></p><div class="s1-actions"><button class="primary" id="s1-daily-read">Read this ayah</button><button class="secondary" id="s1-daily-listen">▶ Listen</button><button class="secondary" id="s1-daily-bookmark">☆ Save ayah</button></div></article><div class="s1-tools"><button type="button" data-s1-open="tasbih"><svg aria-hidden="true"><use href="#i-tasbih"/></svg><b>Tasbih</b><small>Keep count of your dhikr</small></button><button type="button" data-s1-open="explore"><svg aria-hidden="true"><use href="#i-explore"/></svg><b>Explore</b><small>Discover Quran tools</small></button></div>';
    const quick=home.querySelector('.quick-grid');quick?.insertAdjacentElement('beforebegin',node);
    // The streak sits on the top card instead of taking a card of its own.
    const resume=$('#home-continue');
    if(resume){const top=document.createElement('div');top.id='home-top';resume.before(top);top.innerHTML='<div class="s1-streak" id="s1-streak"><b>0</b><span>day streak</span></div>';top.prepend(resume)}
    // Tasbih and Explore are tiles like the rest.
    const tools=node.querySelector('.s1-tools');
    if(quick&&tools){tools.querySelectorAll('button').forEach(button=>{const label=document.createElement('span');label.append(...button.querySelectorAll('b,small'));button.append(label);quick.append(button)});tools.remove()}
  }
  function addQuranTabs(){
    const q=$('#quran-view');if(!q||$('#s1-quran-tabs'))return;
    const tabs=document.createElement('div');tabs.id='s1-quran-tabs';tabs.className='s1-tabs';tabs.innerHTML='<button type="button" data-s1-tab="surah" aria-pressed="true">Surah</button><button type="button" data-s1-tab="juz" aria-pressed="false">Juz</button>';
    q.insertBefore(tabs,$('#surah-search'));
    // All the bookmarks, from a button at the top of the screen. Tap it again for the Surahs.
    const marks=document.createElement('button');marks.type='button';marks.id='saved-top';marks.className='secondary';marks.setAttribute('data-s1-tab','saved');marks.setAttribute('aria-pressed','false');
    marks.innerHTML='<svg class="ui-icon" aria-hidden="true"><use href="#i-bookmark"/></svg> Bookmarks';
    $('.topbar').append(marks);
    marks.addEventListener('click',()=>setQuranTab(marks.getAttribute('aria-pressed')==='true'?'surah':'saved'));
    const panel=document.createElement('div');panel.id='s1-tab-panel';panel.className='s1-tab-panel hidden';q.insertBefore(panel,$('#surah-list'));
    tabs.addEventListener('click',e=>{const b=e.target.closest('[data-s1-tab]');if(!b)return;setQuranTab(b.dataset.s1Tab)});
  }
  function setQuranTab(tab){
    document.querySelectorAll('[data-s1-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s1Tab===tab)));
    $('#surah-search').classList.toggle('hidden',tab!=='surah');$('#surah-list').classList.toggle('hidden',tab!=='surah');$('#s1-tab-panel').classList.toggle('hidden',tab==='surah');
    const host=$('#s1-tab-panel');if(!host)return;
    if(tab==='juz')host.innerHTML='<div class="s1-juz-grid">'+JUZ.map(([j,s,a])=>'<button type="button" class="s1-juz-card" data-surah="'+s+'" data-ayah="'+a+'"><b>Juz '+j+'</b><small>Starts at '+s+':'+a+'</small></button>').join('')+'</div>';
    else if(tab==='saved')renderSaved(host);
  }
  async function renderSaved(host){
    let catalog=[];try{catalog=await QuranData.surahs()}catch(e){}
    if($('#saved-top')?.getAttribute('aria-pressed')!=='true')return;
    const marks=profile().bookmarks||[];
    const name=m=>catalog.find(s=>Number(s.number)===Number(m.surah))?.englishName||'Surah '+Number(m.surah);
    host.innerHTML=marks.length?'<div class="s1-saved-list">'+marks.map((m,i)=>'<div class="s1-saved-row"><button type="button" class="continue-card" data-surah="'+Number(m.surah)+'" data-ayah="'+Number(m.ayah)+'" data-text-edition="'+esc(m.textEdition||'hafs')+'" data-reciter-id="'+esc(m.reciterId||'')+'"><span class="verse-number">★</span><span><b>'+esc(name(m))+'</b><small>Ayah '+Number(m.ayah)+(m.textEdition&&m.textEdition!=='hafs'?' · '+esc(m.textEdition.charAt(0).toUpperCase()+m.textEdition.slice(1)):'')+'</small></span><i>→</i></button><button type="button" class="secondary" data-remove-mark="'+i+'" aria-label="Delete bookmark '+esc(name(m))+' ayah '+Number(m.ayah)+'">✕</button></div>').join('')+'</div>':'<p class="reader-note">Your saved ayahs will appear here. Tap an ayah while reading to save it.</p>';
    host.querySelectorAll('[data-remove-mark]').forEach(button=>button.addEventListener('click',async()=>{
      const mark=marks[Number(button.dataset.removeMark)];
      if(!await QuranAsk('Delete this bookmark?',name(mark)+' · ayah '+Number(mark.ayah),'Delete'))return;
      saveProfile({bookmarks:(profile().bookmarks||[]).filter(m=>JSON.stringify(m)!==JSON.stringify(mark))});
      document.dispatchEvent(new CustomEvent('quran:profile-updated'));
    }));
  }

  function renderStreak(){
    const data=(()=>{try{return JSON.parse(localStorage.getItem(STREAK_KEY)||'{}')}catch(e){return {}}})();
    const el=$('#s1-streak');if(!el)return;
    el.innerHTML='<b>'+Number(data.count||0)+'</b><span>day streak</span>';
  }
  function markReadingDay(){
    const date=today();let data={};try{data=JSON.parse(localStorage.getItem(STREAK_KEY)||'{}')}catch(e){}
    if(data.last===date)return;
    const previous=new Date();previous.setDate(previous.getDate()-1);
    const yesterday=dateKey(previous);
    data.count=data.last===yesterday?Number(data.count||0)+1:1;data.last=date;
    try{localStorage.setItem(STREAK_KEY,JSON.stringify(data))}catch(e){}
    renderStreak();
  }
  let readingClock=null,readingElapsed=0,readingStartedAt=0;
  function stopReadingClock(){
    if(readingClock){clearInterval(readingClock);readingClock=null}
    if(readingStartedAt){readingElapsed+=Date.now()-readingStartedAt;readingStartedAt=0}
  }
  function runReadingClock(){
    if(readingClock)return;
    readingStartedAt=Date.now();
    readingClock=setInterval(()=>{
      if(document.visibilityState==='hidden'){stopReadingClock();return}
      if(readingStartedAt&&Date.now()-readingStartedAt+readingElapsed>=60000){
        stopReadingClock();markReadingDay();
      }
    },1000);
  }
  function startReadingClock(){
    stopReadingClock();readingElapsed=0;
    if(document.body.dataset.view==='reader'&&document.visibilityState!=='hidden')runReadingClock();
  }
  const DAILY_AYAHS='2:43 2:45 2:152 2:153 3:139 3:200 4:106 7:55 7:199 7:204 9:119 11:115 15:98 15:99 17:32 17:80 20:14 22:77 24:56 31:18 31:19 33:41 33:42 33:70 47:7 49:10 51:50 51:55 55:9 55:60 73:8 74:3 74:4 87:14 93:9 93:10 93:11 94:5 94:6 94:7 94:8 99:7 99:8 103:3 108:2'.split(' ');
  let dailyVerse=null;
  // One ayah a day that says what to do or not to do, short enough for the card, jumping around so the Surah changes. The same for everyone.
  function dailyRef(date){
    const day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000; // the phone's calendar date
    const [surah,ayah]=DAILY_AYAHS[day*53%DAILY_AYAHS.length].split(':').map(Number);
    return {surah,ayah};
  }
  window.QuranDaily={ref:dailyRef,async english(ref){
    const list=QuranData.splitBismillah(await QuranData.verses(ref.surah,'abu-bakr-shatri'),ref.surah);
    return list.find(v=>Number(v.numberInSurah)===ref.ayah)?.english||'';
  }};
  async function loadDailyAyah(){
    const host=$('#s1-daily');if(!host||!window.QuranData)return;
    try{
      const catalog=await QuranData.surahs();
      const now=new Date();
      const {surah,ayah}=dailyRef(now);
      const chosen={surah,ayah};
      const p=profile();
      let reciter=p.reciter||'abu-bakr-shatri';
      // The list uses Hafs verse numbers, so other riwayat fall back to a Hafs reciter here.
      if((QuranData.textEditionForReciter(reciter)||'')!=='hafs')reciter='abu-bakr-shatri';
      // Verse 1 arrives with the Bismillah attached; show the verse on its own.
      const list=QuranData.splitBismillah(await QuranData.verses(chosen.surah,reciter),chosen.surah);
      const verse=list.find(v=>Number(v.numberInSurah)===chosen.ayah);
      if(!verse)throw new Error('Daily ayah unavailable');
      dailyVerse={...chosen,arabic:verse.arabic,english:verse.english,textEdition:QuranData.textEditionForReciter(reciter)||'hafs',reciterId:reciter};
      $('#s1-daily-reference').textContent=(catalog.find(s=>Number(s.number)===chosen.surah)?.englishName||'Surah '+chosen.surah)+' · '+chosen.surah+':'+chosen.ayah;
      $('#s1-daily-ar').textContent=verse.arabic||'';$('#s1-daily-en').textContent=verse.english||'';
      const marks=p.bookmarks||[],saved=marks.some(m=>m.surah===chosen.surah&&m.ayah===chosen.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition);
      $('#s1-daily-bookmark').textContent=saved?'★ Saved':'☆ Save ayah';
    }catch(error){$('#s1-daily-reference').textContent='Daily ayah';$('#s1-daily-en').textContent='Connect to the internet to load today’s verified Quran text.'}
  }
  let playDailyAfterOpen=false;
  function openReader(surah,ayah,play=false){
    playDailyAfterOpen=play;
    const b=document.createElement('button');b.type='button';b.hidden=true;b.dataset.surah=String(surah);b.dataset.ayah=String(ayah);
    if(dailyVerse&&dailyVerse.surah===surah&&dailyVerse.ayah===ayah){
      b.dataset.textEdition=dailyVerse.textEdition;
      b.dataset.reciterId=dailyVerse.reciterId;
    }
    document.body.append(b);b.click();b.remove();
  }
  function setupDailyActions(){
    $('#s1-daily-read')?.addEventListener('click',()=>{if(dailyVerse)openReader(dailyVerse.surah,dailyVerse.ayah)});
    $('#s1-daily-listen')?.addEventListener('click',event=>{if(!dailyVerse)return;const button=event.currentTarget;if(AyahPlayer.playing){AyahPlayer.stop();return}button.textContent='■ Stop';AyahPlayer.play([{surah:dailyVerse.surah,ayah:dailyVerse.ayah}],{textEdition:dailyVerse.textEdition,onStatus:message=>{button.title=message;if(/^(Could not|This|Choose|Unknown)/.test(message))$('#s1-daily-reference').textContent=message},onStop:()=>{button.textContent='▶ Listen'}})});
    $('#s1-daily-bookmark')?.addEventListener('click',()=>{if(!dailyVerse)return;const p=profile(),marks=p.bookmarks||[],exists=marks.some(m=>m.surah===dailyVerse.surah&&m.ayah===dailyVerse.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition);const next=exists?marks.filter(m=>!(m.surah===dailyVerse.surah&&m.ayah===dailyVerse.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition)):[{surah:dailyVerse.surah,ayah:dailyVerse.ayah,textEdition:dailyVerse.textEdition,reciterId:dailyVerse.reciterId},...marks];saveProfile({bookmarks:next});$('#s1-daily-bookmark').textContent=exists?'☆ Save ayah':'★ Saved';});
  }
  function addTasbih(){
    if($('#s1-tasbih-view'))return;
    const section=document.createElement('section');section.id='s1-tasbih-view';section.className='hidden';
    section.innerHTML='<div class="intro"><div><span class="eyebrow">DAILY REMEMBRANCE</span><p>A simple counter for your dhikr.</p></div><button class="secondary" data-s1-back>← Back</button></div><div class="panel s1-tasbih"><label for="s1-dhikr">Dhikr</label><input id="s1-dhikr" maxlength="80" value="سُبْحَانَ اللَّهِ"><div class="s1-targets"><button type="button" data-target="33" aria-pressed="true">33</button><button type="button" data-target="100" aria-pressed="false">100</button><button type="button" data-target="0" aria-pressed="false">No target</button></div><button type="button" class="s1-count" id="s1-count" aria-label="Count one repetition"><b id="s1-count-value">0</b><span>Tap to count</span></button><div class="s1-progress"><span id="s1-progress-bar"></span></div><p id="s1-count-status" aria-live="polite">0 of 33</p><div class="s1-actions"><button type="button" class="secondary" id="s1-count-reset">Reset count</button><button type="button" class="secondary" id="s1-count-minus">Undo one</button></div></div>';
    const footer=$('.main footer');if(footer)footer.before(section);else $('.main').append(section);
    let state={date:today(),count:0,target:33,dhikr:'سُبْحَانَ اللَّهِ'};try{const old=JSON.parse(localStorage.getItem(TASBIH_KEY)||'{}');if(old.date===today())state={...state,...old}}catch(e){}
    const persist=()=>{try{localStorage.setItem(TASBIH_KEY,JSON.stringify(state))}catch(e){};$('#s1-count-value').textContent=state.count;$('#s1-count-status').textContent=state.target?state.count+' of '+state.target+(state.count>=state.target?' · Target reached':''):' '+state.count+' repetitions';$('#s1-progress-bar').style.width=state.target?Math.min(100,state.count/state.target*100)+'%':'0%';};
    $('#s1-dhikr').value=state.dhikr;section.querySelectorAll('[data-target]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.target)===state.target)));
    $('#s1-dhikr').addEventListener('input',e=>{state.dhikr=e.target.value;persist()});
    section.querySelectorAll('[data-target]').forEach(b=>b.addEventListener('click',()=>{state.target=Number(b.dataset.target);section.querySelectorAll('[data-target]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));persist()}));
    $('#s1-count').addEventListener('click',()=>{state.count++;persist()});
    $('#s1-count-reset').addEventListener('click',()=>{state.count=0;persist()});
    $('#s1-count-minus').addEventListener('click',()=>{state.count=Math.max(0,state.count-1);persist()});
    persist();
  }
  function addExplore(){
    if($('#explore-view'))return;
    const section=document.createElement('section');section.id='explore-view';section.className='hidden';section.innerHTML='<div class="intro"><div><span class="eyebrow">NOOR QURAN</span><p>Your Quran tools, listening and creative space.</p></div></div><div class="s1-explore-grid"><button data-go="quran"><svg aria-hidden="true"><use href="#i-quran"/></svg><b>Read Quran</b><small>Surahs, Juz and saved ayahs</small></button><button data-go="listen"><svg aria-hidden="true"><use href="#i-listen"/></svg><b>Listen</b><small>Choose a reciter and Surah</small></button><button data-go="reciters"><svg aria-hidden="true"><use href="#i-reciters"/></svg><b>Reciter library</b><small>Explore available recitations</small></button><button data-go="azkar"><svg aria-hidden="true"><use href="#i-azkar"/></svg><b>Azkar</b><small>Daily remembrance</small></button><button data-go="dua"><svg aria-hidden="true"><use href="#i-dua"/></svg><b>Dua</b><small>Browse supplications</small></button><button data-go="studio"><svg aria-hidden="true"><use href="#i-studio"/></svg><b>Video Studio</b><small>Create Quran, Dua and Azkar videos</small></button><button data-go="projects"><svg aria-hidden="true"><use href="#i-projects"/></svg><b>My Projects</b><small>Open your saved videos</small></button><button data-s1-open="tasbih"><svg aria-hidden="true"><use href="#i-tasbih"/></svg><b>Tasbih</b><small>Count your dhikr</small></button><button data-go="stage2"><svg aria-hidden="true"><use href="#i-hifz"/></svg><b>Hifz & Reading Plans</b><small>Memorise, revise and follow a Khatmah</small></button></div>';
    const footer=$('.main footer');if(footer)footer.before(section);else $('.main').append(section);
  }
  function openCustom(view){
    document.querySelectorAll('.main > section[id$="-view"]').forEach(s=>s.classList.add('hidden'));
    $('#editor-view')?.classList.add('hidden');$('#settings-view')?.classList.add('hidden');
    const target=view==='tasbih'?$('#s1-tasbih-view'):view==='home'?$('#home-view'):$('#explore-view');if(target)target.classList.remove('hidden');
    document.body.dataset.view=view;const title=view==='explore'?'Explore':'Tasbih';$('#page-title').textContent=title;
    document.dispatchEvent(new CustomEvent('viewchange',{detail:view}));
  }
  document.addEventListener('click',e=>{
    const open=e.target.closest('[data-s1-open]');if(open){openCustom(open.dataset.s1Open);return}
    if(e.target.closest('[data-s1-back]')){openCustom('home');return}
  });
  document.addEventListener('quran:opened',e=>{
    if(e.detail?.mode==='read')startReadingClock();
    if(!playDailyAfterOpen)return;
    playDailyAfterOpen=false;const modeButton=$('#reader-view [data-mode=listen]');modeButton?.click();setTimeout(()=>$('#player-play')?.click(),0);
  });
  document.addEventListener('viewchange',e=>{
    if(e.detail!=='reader')stopReadingClock();
    if(e.detail==='home'){renderStreak();loadDailyAyah()}
    if(e.detail==='quran'&&$('#saved-top[aria-pressed="true"]'))setQuranTab('saved');
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden')stopReadingClock();
    else if(document.body.dataset.view==='reader'&&readingElapsed<60000&&readingStartedAt===0)runReadingClock();
  });
  document.addEventListener('click',e=>{
    const mode=e.target.closest('#reader-view [data-mode]')?.dataset.mode;
    if(mode==='listen')stopReadingClock();
    else if(mode==='read'&&document.body.dataset.view==='reader'){readingElapsed=0;startReadingClock()}
  });
  document.addEventListener('quran:profile-updated',()=>{
    if(document.body.dataset.view==='quran'&&$('#saved-top[aria-pressed="true"]'))setQuranTab('saved');
    if(dailyVerse){const p=profile(),saved=(p.bookmarks||[]).some(m=>Number(m.surah)===dailyVerse.surah&&Number(m.ayah)===dailyVerse.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition);$('#s1-daily-bookmark').textContent=saved?'★ Saved':'☆ Save ayah'}
  });
  function init(){addHome();addQuranTabs();addTasbih();addExplore();setupDailyActions();renderStreak();loadDailyAyah();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  window.addEventListener('storage',e=>{if(e.key===PROFILE_KEY&&$('#s1-quran-tabs')&&document.body.dataset.view==='quran'&&$('#saved-top[aria-pressed="true"]'))setQuranTab('saved')});
})();