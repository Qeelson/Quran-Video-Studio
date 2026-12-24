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
    node.innerHTML='<div class="s1-welcome"><div><span class="eyebrow">YOUR DAILY QURAN</span><h2>Make room for the words of Allah.</h2><p>Pick up where you left off, or begin with today’s ayah.</p></div><div class="s1-streak" id="s1-streak"><b>0</b><span>day streak</span></div></div><article class="s1-daily panel" id="s1-daily"><div class="s1-card-head"><span class="eyebrow">DAILY AYAH</span><span id="s1-daily-reference">Preparing…</span></div><p class="s1-daily-ar" id="s1-daily-ar" dir="rtl" lang="ar"></p><p class="s1-daily-en" id="s1-daily-en"></p><div class="s1-actions"><button class="primary" id="s1-daily-read">Read this ayah</button><button class="secondary" id="s1-daily-listen">▶ Listen</button><button class="secondary" id="s1-daily-bookmark">☆ Save ayah</button></div></article><div class="s1-tools"><button type="button" data-s1-open="tasbih"><span>📿</span><b>Tasbih</b><small>Keep count of your dhikr</small></button><button type="button" data-s1-open="explore"><span>✧</span><b>Explore</b><small>Discover Quran tools</small></button></div>';
    const quick=home.querySelector('.quick-grid');quick?.insertAdjacentElement('beforebegin',node);
  }
  function addQuranTabs(){
    const q=$('#quran-view');if(!q||$('#s1-quran-tabs'))return;
    const tabs=document.createElement('div');tabs.id='s1-quran-tabs';tabs.className='s1-tabs';tabs.innerHTML='<button type="button" data-s1-tab="surah" aria-pressed="true">Surah</button><button type="button" data-s1-tab="juz" aria-pressed="false">Juz</button><button type="button" data-s1-tab="saved" aria-pressed="false">Saved</button>';
    q.insertBefore(tabs,$('#surah-search'));
    const panel=document.createElement('div');panel.id='s1-tab-panel';panel.className='s1-tab-panel hidden';q.insertBefore(panel,$('#surah-list'));
    tabs.addEventListener('click',e=>{const b=e.target.closest('[data-s1-tab]');if(!b)return;setQuranTab(b.dataset.s1Tab)});
  }
  function setQuranTab(tab){
    document.querySelectorAll('[data-s1-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s1Tab===tab)));
    $('#surah-search').classList.toggle('hidden',tab!=='surah');$('#surah-list').classList.toggle('hidden',tab!=='surah');$('#s1-tab-panel').classList.toggle('hidden',tab==='surah');
    const host=$('#s1-tab-panel');if(!host)return;
    if(tab==='juz')host.innerHTML='<div class="s1-juz-grid">'+JUZ.map(([j,s,a])=>'<button type="button" class="s1-juz-card" data-surah="'+s+'" data-ayah="'+a+'"><span>JUZ '+j+'</span><b>Juz '+j+'</b><small>Starts at '+s+':'+a+'</small></button>').join('')+'</div>';
    else if(tab==='saved'){
      const marks=profile().bookmarks||[];
      host.innerHTML=marks.length?'<div class="s1-saved-list">'+marks.map(m=>'<button type="button" class="continue-card" data-surah="'+Number(m.surah)+'" data-ayah="'+Number(m.ayah)+'" data-text-edition="'+esc(m.textEdition||'hafs')+'" data-reciter-id="'+esc(m.reciterId||'')+'"><span class="verse-number">★</span><span><b>Surah '+Number(m.surah)+'</b><small>Ayah '+Number(m.ayah)+' · '+esc(m.textEdition||'Hafs')+'</small></span><i>→</i></button>').join('')+'</div>':'<p class="reader-note">Your saved ayahs will appear here. Tap the ☆ beside an ayah while reading to save it.</p>';
    }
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
  let dailyVerse=null;
  async function loadDailyAyah(){
    const host=$('#s1-daily');if(!host||!window.QuranData)return;
    try{
      const catalog=await QuranData.surahs();
      const total=catalog.reduce((n,s)=>n+Number(s.numberOfAyahs||0),0);
      let offset=Math.floor(new Date().setHours(0,0,0,0)/86400000)%total,chosen=null;
      for(const s of catalog){const count=Number(s.numberOfAyahs||0);if(offset<count){chosen={surah:Number(s.number),ayah:offset+1};break}offset-=count}
      if(!chosen)chosen={surah:1,ayah:1};
      const p=profile();
      let reciter=p.reciter||'abu-bakr-shatri';
      if(!QuranData.textEditionForReciter(reciter))reciter='abu-bakr-shatri';
      const list=await QuranData.verses(chosen.surah,reciter);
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
    $('#s1-daily-listen')?.addEventListener('click',()=>{if(dailyVerse)openReader(dailyVerse.surah,dailyVerse.ayah,true)});
    $('#s1-daily-bookmark')?.addEventListener('click',()=>{if(!dailyVerse)return;const p=profile(),marks=p.bookmarks||[],exists=marks.some(m=>m.surah===dailyVerse.surah&&m.ayah===dailyVerse.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition);const next=exists?marks.filter(m=>!(m.surah===dailyVerse.surah&&m.ayah===dailyVerse.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition)):[{surah:dailyVerse.surah,ayah:dailyVerse.ayah,textEdition:dailyVerse.textEdition,reciterId:dailyVerse.reciterId},...marks];saveProfile({bookmarks:next});$('#s1-daily-bookmark').textContent=exists?'☆ Save ayah':'★ Saved';});
  }
  function addTasbih(){
    if($('#s1-tasbih-view'))return;
    const section=document.createElement('section');section.id='s1-tasbih-view';section.className='hidden';
    section.innerHTML='<div class="intro"><div><span class="eyebrow">DAILY REMEMBRANCE</span><h2>Tasbih</h2><p>A simple counter for your dhikr.</p></div><button class="secondary" data-s1-back>← Back</button></div><div class="panel s1-tasbih"><label for="s1-dhikr">Dhikr</label><input id="s1-dhikr" maxlength="80" value="سُبْحَانَ اللَّهِ"><div class="s1-targets"><button type="button" data-target="33" aria-pressed="true">33</button><button type="button" data-target="100" aria-pressed="false">100</button><button type="button" data-target="0" aria-pressed="false">No target</button></div><button type="button" class="s1-count" id="s1-count" aria-label="Count one repetition"><b id="s1-count-value">0</b><span>Tap to count</span></button><div class="s1-progress"><span id="s1-progress-bar"></span></div><p id="s1-count-status" aria-live="polite">0 of 33</p><div class="s1-actions"><button type="button" class="secondary" id="s1-count-reset">Reset count</button><button type="button" class="secondary" id="s1-count-minus">Undo one</button></div></div>';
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
    const section=document.createElement('section');section.id='explore-view';section.className='hidden';section.innerHTML='<div class="intro"><div><span class="eyebrow">NOOR QURAN</span><h2>Explore</h2><p>Your Quran tools, listening and creative space.</p></div></div><div class="s1-explore-grid"><button data-go="quran"><b>📖 Read Quran</b><small>Surahs, Juz and saved ayahs</small></button><button data-go="listen"><b>♫ Listen</b><small>Choose a reciter and Surah</small></button><button data-go="reciters"><b>Reciter library</b><small>Explore available recitations</small></button><button data-go="azkar"><b>📿 Azkar</b><small>Daily remembrance</small></button><button data-go="dua"><b>🤲 Dua</b><small>Browse supplications</small></button><button data-go="studio"><b>✧ Video Studio</b><small>Create Quran, Dua and Azkar videos</small></button><button data-go="projects"><b>My Projects</b><small>Open your saved videos</small></button><button data-s1-open="tasbih"><b>Tasbih</b><small>Count your dhikr</small></button><button data-go="stage2"><b>Hifz & Reading Plans</b><small>Memorise, revise and follow a Khatmah</small></button></div>';
    const footer=$('.main footer');if(footer)footer.before(section);else $('.main').append(section);
  }
  let sleepTimer=null,sleepDeadline=0,sleepTimeInput=null,sleepAyahInput=null,sleepStatus=null;
  let sleepAyahLimit=0,sleepAyahsSeen=new Set(),sleepActive=false;
  function stopForSleepLimit(reason){
    if(!sleepActive)return;
    sleepActive=false;clearTimeout(sleepTimer);sleepTimer=null;sleepDeadline=0;
    if($('#player-play')?.getAttribute('aria-label')==='Pause')$('#player-play').click();
    if(sleepStatus)sleepStatus.textContent=reason;
  }
  function checkSleepDeadline(){
    if(!sleepActive||!sleepDeadline||Date.now()<sleepDeadline)return;
    stopForSleepLimit('Sleep timer finished.');
  }
  function scheduleSleepCheck(){
    clearTimeout(sleepTimer);if(!sleepActive||!sleepDeadline)return;
    sleepTimer=setTimeout(checkSleepDeadline,Math.max(50,sleepDeadline-Date.now()));
  }
  function addSleepTimer(){
    const bar=$('.reader-options');if(!bar||$('#s1-sleep-timer'))return;
    const wrap=document.createElement('div');wrap.id='s1-sleep-timer';wrap.className='s1-sleep-panel';
    wrap.innerHTML='<strong>Sleep timer</strong><div class="s1-sleep-fields"><label>Minutes <input id="s1-sleep-minutes" type="number" min="1" step="1" inputmode="numeric" placeholder="Enter minutes"></label><label>Ayahs <input id="s1-sleep-ayahs" type="number" min="1" step="1" inputmode="numeric" placeholder="Enter ayah count"></label></div><div class="s1-sleep-actions"><button type="button" id="s1-sleep-start">Start</button><button type="button" id="s1-sleep-cancel">Cancel</button></div><small id="s1-sleep-status" aria-live="polite">Choose either minutes or ayah count.</small>';
    bar.append(wrap);
    sleepTimeInput=$('#s1-sleep-minutes');sleepAyahInput=$('#s1-sleep-ayahs');sleepStatus=$('#s1-sleep-status');
    sleepTimeInput.addEventListener('input',()=>{if(sleepTimeInput.value.trim()!=='')sleepAyahInput.value=''});
    sleepAyahInput.addEventListener('input',()=>{if(sleepAyahInput.value.trim()!=='')sleepTimeInput.value=''});
    $('#s1-sleep-start').addEventListener('click',()=>{
      const minutes=sleepTimeInput.value.trim()===''?0:Number(sleepTimeInput.value);
      const ayahs=sleepAyahInput.value.trim()===''?0:Number(sleepAyahInput.value);
      if((minutes===0&&ayahs===0)||(minutes>0&&ayahs>0)||!Number.isSafeInteger(minutes)||!Number.isSafeInteger(ayahs)||minutes<0||ayahs<0||minutes>10080){
        sleepStatus.textContent='Enter either a positive whole number of minutes or an ayah count, not both. Maximum time is 10,080 minutes.';return;
      }
      clearTimeout(sleepTimer);sleepActive=true;sleepAyahLimit=ayahs;sleepAyahsSeen=new Set();
      sleepDeadline=minutes?Date.now()+minutes*60000:0;scheduleSleepCheck();
      sleepStatus.textContent=minutes?minutes+' minute timer active.':ayahs+' ayah timer active.';
    });
    $('#s1-sleep-cancel').addEventListener('click',()=>{
      sleepActive=false;sleepDeadline=0;sleepAyahLimit=0;sleepAyahsSeen.clear();clearTimeout(sleepTimer);sleepTimer=null;
      sleepStatus.textContent='Sleep timer cancelled.';
    });
    document.addEventListener('visibilitychange',checkSleepDeadline);
    document.addEventListener('quran:ayah-played',e=>{
      if(!sleepActive||!sleepAyahLimit)return;
      const key=String(e.detail?.surah)+':'+String(e.detail?.ayah);
      if(sleepAyahsSeen.has(key))return;
      sleepAyahsSeen.add(key);
      const remaining=Math.max(0,sleepAyahLimit-sleepAyahsSeen.size);
      if(remaining===0)stopForSleepLimit('Stopped after '+sleepAyahLimit+' ayahs.');
      else if(sleepStatus)sleepStatus.textContent=remaining+' ayahs remaining.';
    });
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
    if(e.detail==='quran'&&$('#s1-quran-tabs [data-s1-tab="saved"][aria-pressed="true"]'))setQuranTab('saved');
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
    if(document.body.dataset.view==='quran'&&$('#s1-quran-tabs [data-s1-tab="saved"][aria-pressed="true"]'))setQuranTab('saved');
    if(dailyVerse){const p=profile(),saved=(p.bookmarks||[]).some(m=>Number(m.surah)===dailyVerse.surah&&Number(m.ayah)===dailyVerse.ayah&&(m.textEdition||'hafs')===dailyVerse.textEdition);$('#s1-daily-bookmark').textContent=saved?'★ Saved':'☆ Save ayah'}
  });
  function init(){addHome();addQuranTabs();addTasbih();addExplore();setupDailyActions();addSleepTimer();renderStreak();loadDailyAyah();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  window.addEventListener('storage',e=>{if(e.key===PROFILE_KEY&&$('#s1-quran-tabs')&&document.body.dataset.view==='quran'&&$('#s1-quran-tabs [data-s1-tab="saved"][aria-pressed="true"]'))setQuranTab('saved')});
})();