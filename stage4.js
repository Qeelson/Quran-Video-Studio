/* Stage 4: Ramadan Companion and local-first Study Circles. */
(() => {
  'use strict';
  const KEY = 'quranStudioStage4';
  const $ = s => document.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const defaults = () => ({ ramadan: { startDate:'', suhoor:'04:30', iftar:'18:30', logs:{} }, circles:[], selectedCircle:null });
  const read = () => { try { const raw=JSON.parse(localStorage.getItem(KEY)||'{}'), base=defaults(); return { ...base, ...raw, ramadan:{...base.ramadan,...(raw.ramadan||{}),logs:{...(raw.ramadan?.logs||{})}}, circles:Array.isArray(raw.circles)?raw.circles:[] }; } catch (_) { return defaults(); } };
  const save = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); document.dispatchEvent(new CustomEvent('quran:stage4-updated')); } catch (_) { status('Could not save Stage 4 data on this device.', true); } };
  const status = (message, error=false) => { const node=$('#s4-status'); if(node){node.textContent=message;node.dataset.error=String(error);} };
  const logFor = (data, day=today()) => data.ramadan.logs[day] || {};
  const currentCircle = data => data.circles.find(c=>c.id===data.selectedCircle) || data.circles[0] || null;
  const weekStart = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const weekPages = m => m.week === weekStart() ? Number(m.weekPages||0) : 0;
  // Totals cover the Ramadan that begins on the chosen date (at most 30 days).
  const seasonLogs = r => Object.entries(r.logs).filter(([day]) => { const n = dayNumber(r.startDate, day); return !r.startDate || (n >= 1 && n <= 30); }).map(([, log]) => log);
  // Combine two copies of a circle without losing anyone's progress.
  function mergeCircle(mine, theirs) {
    const members = new Map();
    for (const m of [...(mine?.members||[]), ...theirs.members]) {
      if (!m || !String(m.name||'').trim()) continue;
      const key = String(m.name).trim().toLowerCase(), old = members.get(key);
      if (!old) { members.set(key, { ...m }); continue; }
      const week = [old.week||'', m.week||''].sort()[1];
      members.set(key, { name: old.name, pages: Math.max(Number(old.pages||0), Number(m.pages||0)), ayahs: Math.max(Number(old.ayahs||0), Number(m.ayahs||0)),
        week, weekPages: Math.max(old.week === week ? Number(old.weekPages||0) : 0, m.week === week ? Number(m.weekPages||0) : 0) });
    }
    return { ...theirs, members: [...members.values()] };
  }
  const prayerNames = ['Fajr','Dhuhr','Asr','Maghrib','Isha'];
  function dayNumber(start, day=today()) {
    if (!start) return null;
    const a = new Date(start+'T12:00:00'), b = new Date(day+'T12:00:00');
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
    return Math.floor((b-a)/86400000)+1;
  }
  function renderRamadan() {
    const data=read(), r=data.ramadan, day=today(), log=logFor(data,day), n=dayNumber(r.startDate);
    const fasts=seasonLogs(r).filter(x=>x.fasted).length;
    const pages=seasonLogs(r).reduce((sum,x)=>sum+Number(x.pages||0),0);
    $('#s4-ramadan-panel').innerHTML =
      '<div class="s4-section-head"><div><span class="eyebrow">DAILY WORSHIP ROUTINE</span><h3>Ramadan Companion</h3><p>Set your local timetable and record your daily worship. Times are entered by you; the app does not guess prayer or fasting times.</p></div><span class="s4-count">'+fasts+' fasts logged</span></div>'+
      '<div class="s4-settings-grid"><label>First day of Ramadan<input type="date" id="s4-start-date" value="'+esc(r.startDate)+'"></label><label>Suhoor ends<input type="time" id="s4-suhoor" value="'+esc(r.suhoor)+'"></label><label>Iftar time<input type="time" id="s4-iftar" value="'+esc(r.iftar)+'"></label><button type="button" class="primary" data-s4-action="save-ramadan-settings">Save timetable</button></div>'+
      '<div class="s4-summary-grid"><div><b>'+(n>0&&n<=30?'Day '+n:'—')+'</b><span>'+(n>0&&n<=30?'Ramadan day':n>30?'Set the next start date':'Set Ramadan start date')+'</span></div><div><b>'+fasts+'</b><span>Fasts recorded</span></div><div><b>'+pages+'</b><span>Quran pages read</span></div></div>'+
      '<div class="s4-timetable"><article><small>SUHOOR ENDS</small><b>'+esc(r.suhoor||'Not set')+'</b></article><article><small>IFTAR</small><b>'+esc(r.iftar||'Not set')+'</b></article></div>'+
      '<div class="s4-daily-card"><div class="s4-section-head"><div><span class="eyebrow">TODAY · '+esc(day)+'</span><h4>Daily check-in</h4></div><label class="s4-check"><input type="checkbox" id="s4-fasted" '+(log.fasted?'checked':'')+'> Fast completed</label></div>'+
      '<div class="s4-prayers">'+prayerNames.map(name=>'<label><input type="checkbox" data-s4-prayer="'+name+'" '+(log.prayers?.[name]?'checked':'')+'> '+name+'</label>').join('')+'</div>'+
      '<label class="s4-check"><input type="checkbox" id="s4-taraweeh" '+(log.taraweeh?'checked':'')+'> Taraweeh completed</label>'+
      '<label class="s4-pages">Quran pages read today<input type="number" id="s4-pages" min="0" max="604" step="1" value="'+Number(log.pages||0)+'"></label>'+
      '<button type="button" class="primary" data-s4-action="save-daily-log">Save today’s progress</button></div>'+
      '<p class="s4-note">Prayer check-ins and timetable entries are personal records, not verified prayer-time calculations. Your data stays on this device.</p>';
  }
  function renderCircles() {
    const data=read(), circle=currentCircle(data), host=$('#s4-circles-panel');
    const circleList=data.circles.map(c=>'<option value="'+esc(c.id)+'" '+(circle?.id===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('');
    host.innerHTML='<div class="s4-section-head"><div><span class="eyebrow">LEARN TOGETHER</span><h3>Study Circles</h3><p>Create a small Quran reading or memorisation group and track each member’s goals.</p></div><span class="s4-count">'+data.circles.length+' circles</span></div>'+
      '<form class="s4-create-form" id="s4-create-circle"><label>Circle name<input name="name" maxlength="60" required placeholder="e.g. Morning Quran Circle"></label><label>Your display name<input name="member" maxlength="40" required placeholder="Name shown to the group"></label><label>Weekly target (pages)<input name="goal" type="number" min="1" max="604" value="20" required></label><button class="primary" type="submit">Create circle</button></form>'+
      (circle?'<div class="s4-circle-tools"><label>Selected circle<select id="s4-circle-select">'+circleList+'</select></label><button type="button" class="secondary" data-s4-action="export-circle">Share circle data</button></div>'+
      '<div class="s4-circle-card"><div class="s4-section-head"><div><span class="eyebrow">YOUR STUDY GROUP</span><h4>'+esc(circle.name)+'</h4><p>Reading goal: '+Number(circle.goal||20)+' pages per member</p></div><span class="s4-count">'+circle.members.length+' members</span></div>'+
      '<form id="s4-add-member" class="s4-inline-form"><label>Add member name<input name="member" maxlength="40" required placeholder="Member name"></label><button class="secondary" type="submit">Add member</button></form>'+
      '<div class="s4-member-list">'+circle.members.map((m,i)=>'<article class="s4-member"><div><b>'+esc(m.name)+'</b><small>'+weekPages(m)+' pages this week · '+Number(m.pages||0)+' in total · '+Number(m.ayahs||0)+' ayahs logged</small><div class="s4-progress"><span style="width:'+Math.min(100,weekPages(m)/Math.max(1,Number(circle.goal||20))*100)+'%"></span></div></div><div class="s4-member-actions"><input type="number" min="1" max="604" value="1" aria-label="Progress amount" data-s4-amount="'+i+'"><button type="button" class="secondary" data-s4-action="add-pages" data-member="'+i+'">+ Pages</button><button type="button" class="secondary" data-s4-action="add-ayahs" data-member="'+i+'">+ Ayahs</button></div></article>').join('')+'</div>'+
      '<div class="s4-invite"><b>Share / join</b><p>Export the circle data and send it to members. They can import it on their device. Changes are not live-synchronised.</p><textarea id="s4-import-data" rows="3" placeholder="Paste a shared circle code here to join or update a circle"></textarea><div class="s4-actions"><button type="button" class="secondary" data-s4-action="import-circle">Import shared circle</button><button type="button" class="secondary" data-s4-action="delete-circle">Delete this circle</button></div></div></div>':
      '<div class="s4-empty">You have not created a study circle yet. Create one above to start tracking shared goals on this device.</div>')+
      '<p class="s4-note">Study Circles currently use share/import files for group updates. Real-time online accounts and cloud sync are not enabled in this GitHub Pages app.</p>';
  }
  function render() {
    const data=read();
    const tab=document.querySelector('[data-s4-tab][aria-pressed="true"]')?.dataset.s4Tab||'ramadan';
    $('#stage4-view').innerHTML='<div class="s4-hero"><span class="eyebrow">RAMADAN & COMMUNITY</span><h2>Build a steady routine, together</h2><p>Keep track of Ramadan worship and organise Quran study with a small circle.</p></div>'+
      '<div class="s4-tabs" role="tablist"><button type="button" data-s4-tab="ramadan" aria-pressed="'+(tab==='ramadan')+'">Ramadan Companion</button><button type="button" data-s4-tab="circles" aria-pressed="'+(tab==='circles')+'">Study Circles</button></div>'+
      '<section id="s4-ramadan-panel" class="s4-panel '+(tab==='ramadan'?'':'hidden')+'"></section><section id="s4-circles-panel" class="s4-panel '+(tab==='circles'?'':'hidden')+'"></section><p id="s4-status" class="s4-status" role="status" aria-live="polite"></p>';
    renderRamadan(); renderCircles();
    document.querySelectorAll('[data-s4-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.s4Tab===tab)));
  }
  function setTab(tab) {
    document.querySelectorAll('[data-s4-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s4Tab===tab)));
    $('#s4-ramadan-panel')?.classList.toggle('hidden',tab!=='ramadan');
    $('#s4-circles-panel')?.classList.toggle('hidden',tab!=='circles');
  }
  function exportCircle(circle) {
    const payload={type:'quran-studio-study-circle',version:1,circle:{...circle,updatedAt:Date.now()}};
    return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  }
  function importCircle(code) {
    const payload=JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if(payload.type!=='quran-studio-study-circle'||!payload.circle?.name||!Array.isArray(payload.circle.members)) throw new Error('This is not a valid Quran Studio circle share code.');
    const data=read(), incoming=payload.circle, index=data.circles.findIndex(c=>c.id===incoming.id);
    const merged=mergeCircle(data.circles[index],incoming); if(index>=0) data.circles[index]=merged; else data.circles.push(merged);
    data.selectedCircle=incoming.id; save(data); render(); status('Study circle imported on this device.');
  }
  function onSubmit(event) {
    if(event.target.id==='s4-create-circle') {
      event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')||'').trim(),member=String(form.get('member')||'').trim(),goal=Number(form.get('goal')||20);
      if(!name||!member||!Number.isInteger(goal)||goal<1||goal>604)return status('Enter a circle name, member name and valid weekly page goal.',true);
      const data=read(),circle={id:'circle-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name,goal,members:[{name:member,pages:0,ayahs:0}],createdAt:Date.now()};
      data.circles.push(circle);data.selectedCircle=circle.id;save(data);render();setTab('circles');status('Study circle created.');
    }
    if(event.target.id==='s4-add-member') {
      event.preventDefault();const name=String(new FormData(event.target).get('member')||'').trim();if(!name)return;
      const data=read(),circle=currentCircle(data);if(!circle)return;circle.members.push({name,pages:0,ayahs:0});save(data);render();setTab('circles');status('Member added.');
    }
  }
  function onChange(event) {
    if(event.target.id==='s4-circle-select'){const data=read();data.selectedCircle=event.target.value;save(data);render();setTab('circles');return;}
    if(event.target.matches('[data-s4-prayer],#s4-fasted,#s4-taraweeh,#s4-pages')) {
      const data=read(),log=logFor(data);if(event.target.id==='s4-fasted')log.fasted=event.target.checked;
      else if(event.target.id==='s4-taraweeh')log.taraweeh=event.target.checked;
      else if(event.target.matches('[data-s4-prayer]')){log.prayers=log.prayers||{};log.prayers[event.target.dataset.s4Prayer]=event.target.checked;}
      else log.pages=Math.max(0,Math.min(604,Number(event.target.value)||0));
      data.ramadan.logs[today()]=log;save(data);
    }
  }
  function onClick(event) {
    const tab=event.target.closest('[data-s4-tab]');if(tab){setTab(tab.dataset.s4Tab);return;}
    const button=event.target.closest('[data-s4-action]');if(!button)return;
    const action=button.dataset.s4Action,data=read(),circle=currentCircle(data);
    if(action==='save-ramadan-settings'){
      data.ramadan.startDate=$('#s4-start-date').value;data.ramadan.suhoor=$('#s4-suhoor').value;data.ramadan.iftar=$('#s4-iftar').value;save(data);renderRamadan();status('Ramadan timetable saved.');
    } else if(action==='save-daily-log'){
      const pages=Number($('#s4-pages').value);if(!Number.isInteger(pages)||pages<0||pages>604)return status('Enter a whole number of pages from 0 to 604.',true);
      const log=logFor(data);log.fasted=$('#s4-fasted').checked;log.taraweeh=$('#s4-taraweeh').checked;log.prayers={};document.querySelectorAll('[data-s4-prayer]').forEach(x=>log.prayers[x.dataset.s4Prayer]=x.checked);log.pages=pages;data.ramadan.logs[today()]=log;save(data);renderRamadan();status('Today’s Ramadan progress saved.');
    } else if(action==='export-circle'&&circle){
      const code=exportCircle(circle),field=$('#s4-import-data');field.value=code;field.focus();field.select();if(navigator.clipboard?.writeText)navigator.clipboard.writeText(code).then(()=>status('Circle share code copied.')).catch(()=>status('Share code is ready in the text box; copy it manually.'));else status('Share code is ready in the text box; copy it manually.');
    } else if(action==='import-circle'){
      try{importCircle($('#s4-import-data').value);}catch(error){status(error.message||'Could not import that circle.',true);}
    } else if((action==='add-pages'||action==='add-ayahs')&&circle){
      const index=Number(button.dataset.member),member=circle.members[index];if(!member)return;
      const field=action==='add-pages'?'pages':'ayahs',amount=Number(button.parentElement.querySelector('[data-s4-amount]')?.value||1);
      if(!Number.isInteger(amount)||amount<1||amount>604)return status('Enter a whole number from 1 to 604.',true);
      member[field]=Number(member[field]||0)+amount;if(field==='pages'){member.weekPages=weekPages(member)+amount;member.week=weekStart();}save(data);renderCircles();status('Member progress updated.');
    } else if(action==='delete-circle'&&circle){
      data.circles=data.circles.filter(c=>c.id!==circle.id);data.selectedCircle=data.circles[0]?.id||null;save(data);renderCircles();status('Study circle deleted from this device.');
    }
  }
  function init() {
    if($('#stage4-view'))return;
    const section=document.createElement('section');section.id='stage4-view';section.className='hidden s4-view';
    const main = document.querySelector('.main'), footer = main.querySelector(':scope > footer');
    if (footer) footer.before(section); else main.append(section);
    section.addEventListener('click',onClick);section.addEventListener('change',onChange);section.addEventListener('submit',onSubmit);
    render();
    document.addEventListener('viewchange',event=>{if(event.detail==='stage4')render();});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();