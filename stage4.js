/* Stage 4: Ramadan Companion and local-first Study Circles. */
(() => {
  'use strict';
  const KEY = 'quranStudioStage4';
  const $ = s => document.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const defaults = () => ({ ramadan: { startDate:'', suhoor:'04:30', iftar:'18:30', logs:{}, auto:true, khatmah:1, madeUp:0, remind:false }, circles:[], selectedCircle:null });
  const read = () => { try { const raw=JSON.parse(localStorage.getItem(KEY)||'{}'), base=defaults(); return { ...base, ...raw, ramadan:{...base.ramadan,...(raw.ramadan||{}),logs:{...(raw.ramadan?.logs||{})}}, circles:Array.isArray(raw.circles)?raw.circles:[] }; } catch (_) { return defaults(); } };
  const save = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); document.dispatchEvent(new CustomEvent('quran:stage4-updated')); } catch (_) { status('Could not save Stage 4 data on this device.', true); } };
  const status = (message, error=false) => { const node=$('#s4-status'); if(node){node.textContent=message;node.dataset.error=String(error);} };
  const logFor = (data, day=today()) => data.ramadan.logs[day] || {};
  const currentCircle = data => data.circles.find(c=>c.id===data.selectedCircle) || data.circles[0] || null;
  const weekStart = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const weekPages = m => m.week === weekStart() ? Number(m.weekPages||0) : 0;
  // Totals cover the Ramadan that begins on the chosen date (at most 30 days).
  const seasonLogs = r => Object.entries(r.logs).filter(([day]) => { const n = dayNumber(r.startDate, day); return !r.startDate || (n >= 1 && n <= 30); }).map(([, log]) => log);
  const lower = name => String(name||'').trim().toLowerCase();
  // Each Juz keeps whichever change is newer; a newer round replaces an older one.
  function mergeKhatmah(a, b) {
    const x = cleanKhatmah(a), y = cleanKhatmah(b);
    if (x.round !== y.round) return x.round > y.round ? x : y;
    const juz = { ...x.juz };
    for (const [n, item] of Object.entries(y.juz)) if (!juz[n] || item.at > juz[n].at) juz[n] = item;
    return { round: x.round, juz };
  }
  function cleanKhatmah(k) {
    const juz = {};
    for (let n = 1; n <= 30; n++) { const item = k?.juz?.[n]; if (item) juz[n] = { by: String(item.by||'').slice(0,40), done: !!item.done, at: Number(item.at)||0 }; }
    return { round: Math.max(1, Math.floor(Number(k?.round)||1)), juz };
  }
  // Combine two copies of a circle without losing anyone's progress.
  function mergeCircle(mine, theirs) {
    const removed = { ...(mine?.removed||{}) };
    for (const [name, at] of Object.entries(theirs.removed||{})) removed[name] = Math.max(Number(removed[name]||0), Number(at)||0);
    const members = new Map();
    for (const m of [...(mine?.members||[]), ...theirs.members]) {
      if (!m || !String(m.name||'').trim()) continue;
      const key = lower(m.name), old = members.get(key);
      if (Number(removed[key]||0) > Number(m.added||0)) continue;
      if (!old) { members.set(key, { ...m, name: String(m.name).trim().slice(0,40) }); continue; }
      const week = [old.week||'', m.week||''].sort()[1];
      members.set(key, { name: old.name, added: Math.max(Number(old.added||0), Number(m.added||0)), pages: Math.max(Number(old.pages||0), Number(m.pages||0)), ayahs: Math.max(Number(old.ayahs||0), Number(m.ayahs||0)),
        week, weekPages: Math.max(old.week === week ? Number(old.weekPages||0) : 0, m.week === week ? Number(m.weekPages||0) : 0) });
    }
    const settings = mine && Number(mine.settingsAt||0) > Number(theirs.settingsAt||0) ? mine : theirs;
    return { id: String(theirs.id), name: String(settings.name).slice(0,60), goal: Math.max(1, Math.min(604, Number(settings.goal)||20)), settingsAt: Number(settings.settingsAt||0),
      createdAt: Number(theirs.createdAt||mine?.createdAt||Date.now()), removed, members: [...members.values()], khatmah: mergeKhatmah(mine?.khatmah, theirs.khatmah) };
  }
  const prayerNames = ['Fajr','Dhuhr','Asr','Maghrib','Isha'];
  function dayNumber(start, day=today()) {
    if (!start) return null;
    const a = new Date(start+'T12:00:00'), b = new Date(day+'T12:00:00');
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
    return Math.floor((b-a)/86400000)+1;
  }
  const dateOf = (start, n) => { const d = new Date(start+'T12:00:00'); d.setDate(d.getDate()+n-1); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const hhmm = date => date ? String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0') : '';
  const place = () => { try { return JSON.parse(localStorage.getItem('quranStudioStage3')||'{}'); } catch (_) { return {}; } };
  // Fajr and Maghrib for a day, worked out from the location saved in Phone features.
  function calculated(date) {
    const saved = place();
    if (!saved.place || !window.QuranPrayer) return null;
    const list = window.QuranPrayer.times(date, saved.place, saved.prayer?.method||'mwl', saved.prayer?.asr||1);
    const fajr = list.find(p=>p.name==='Fajr')?.time, maghrib = list.find(p=>p.name==='Maghrib')?.time;
    return fajr && maghrib ? { fajr, maghrib } : null;
  }
  function timesFor(r, date) {
    const auto = r.auto ? calculated(date) : null;
    if (auto) return { suhoor: auto.fajr, iftar: auto.maghrib, auto: true };
    const at = value => { const [h,m] = String(value||'').split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m) : null; };
    return { suhoor: at(r.suhoor), iftar: at(r.iftar), auto: false };
  }
  function countdown() {
    const node = $('#s4-countdown'); if (!node) return;
    const r = read().ramadan, now = new Date(), t = timesFor(r, now);
    let label = 'Suhoor ends', at = t.suhoor;
    if (at && at <= now) { label = 'Iftar'; at = t.iftar; }
    if (!at || at <= now) { label = 'Suhoor ends'; at = timesFor(r, new Date(now.getFullYear(), now.getMonth(), now.getDate()+1)).suhoor; }
    if (!at) { node.textContent = 'Set your times below'; return; }
    const minutes = Math.max(1, Math.round((at-now)/60000));
    node.textContent = label+' in '+(minutes>=60 ? Math.floor(minutes/60)+' h ' : '')+(minutes%60)+' min';
  }
  let chosenDay = null;
  const pagesBefore = (r, day) => Object.entries(r.logs).filter(([d]) => { const n=dayNumber(r.startDate,d); return d<day && (!r.startDate || (n>=1&&n<=30)); }).reduce((sum,[,x])=>sum+Number(x.pages||0),0);
  // What to read today to finish on the 30th day.
  function quranGoal(r) {
    const n = dayNumber(r.startDate), total = 604*Math.max(1, Number(r.khatmah)||1);
    const before = r.startDate ? pagesBefore(r, today()) : 0, todayPages = Number(r.logs[today()]?.pages||0);
    const target = Math.ceil(Math.max(0, total-before) / (n>=1&&n<=30 ? 31-n : 30));
    return { total, done: seasonLogs(r).reduce((sum,x)=>sum+Number(x.pages||0),0), target, todayPages, left: Math.max(0, target-todayPages) };
  }
  function iftarDuas() {
    return (window.AzkarData?.entries||[]).filter(e=>e.id==='hisnul-muslim-176'||e.id==='hisnul-muslim-177')
      .map(e=>'<p class="s4-arabic" dir="rtl" lang="ar">'+esc(e.arabic)+'</p><p class="s4-meaning">'+esc(e.translation)+'</p>').join('');
  }
  function renderRamadan() {
    const data=read(), r=data.ramadan, now=today(), n=dayNumber(r.startDate), inSeason=n>=1&&n<=30;
    const day=chosenDay&&chosenDay<=now?chosenDay:now, log=logFor(data,day);
    const fasts=seasonLogs(r).filter(x=>x.fasted).length, missed=Object.values(r.logs).filter(x=>x.missed).length, owed=Math.max(0, missed-Number(r.madeUp||0));
    const goal=quranGoal(r), times=timesFor(r,new Date()), hasPlace=!!place().place;
    const check=(id,text,on)=>'<label class="s4-check"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'> '+text+'</label>';
    const calendar=r.startDate?'<div class="s4-daily-card"><div class="s4-section-head"><div><span class="eyebrow">YOUR 30 DAYS</span><h4>Calendar</h4><p>Tap a day to see it or fill in what you missed.</p></div></div><div class="s4-calendar">'+
      Array.from({length:30},(_,i)=>{const date=dateOf(r.startDate,i+1),x=r.logs[date]||{},future=date>now;
        return '<button type="button" data-s4-day="'+date+'" '+(future?'disabled':'')+' class="'+(x.fasted?'fasted ':x.missed?'missed ':'')+(i>=20?'lastten ':'')+(date===day?'chosen':'')+'" aria-label="Day '+(i+1)+(x.fasted?', fasted':x.missed?', missed':'')+'">'+(i+1)+'<small>'+(x.fasted?'✓':x.missed?'✕':'')+'</small></button>';}).join('')+
      '</div><p class="s4-note">✓ fasted · ✕ missed · gold border: the last ten nights</p></div>':'';
    $('#s4-ramadan-panel').innerHTML =
      '<div class="s4-section-head"><div><span class="eyebrow">DAILY WORSHIP ROUTINE</span><h3>Ramadan Companion</h3><p>Your times, fasts, prayers and Quran goal in one place.</p></div><span class="s4-count">'+fasts+' fasts logged</span></div>'+
      '<div class="s4-next"><small>'+(inSeason?'DAY '+n+' OF RAMADAN':n>30?'SET THE NEXT START DATE':r.startDate?'RAMADAN HAS NOT STARTED':'SET THE FIRST DAY BELOW')+'</small><b id="s4-countdown" aria-live="off"></b></div>'+
      (n>=20&&n<=30?'<div class="s4-lastten">🌙 The last ten nights. Seek Laylat al-Qadr with prayer, Quran and dua.</div>':'')+
      '<div class="s4-timetable"><article><small>SUHOOR ENDS</small><b>'+esc(times.suhoor?clock(times.suhoor):'Not set')+'</b></article><article><small>IFTAR</small><b>'+esc(times.iftar?clock(times.iftar):'Not set')+'</b></article></div>'+
      '<p class="s4-note">'+(times.auto?'Calculated from your saved location. Follow your local mosque if it differs.':r.auto&&!hasPlace?'To fill these in automatically, save your location in Phone features.':'Using the times you typed.')+'</p>'+
      (hasPlace?'':'<div class="s4-actions"><button type="button" class="secondary" data-go="stage3">Set my location</button></div>')+
      '<div class="s4-settings-grid"><label>First day of Ramadan<input type="date" id="s4-start-date" value="'+esc(r.startDate)+'"></label>'+
      '<label class="s4-check"><input type="checkbox" id="s4-auto" '+(r.auto?'checked':'')+'> Calculate times for me</label>'+
      '<label>Suhoor ends<input type="time" id="s4-suhoor" value="'+esc(times.auto?hhmm(times.suhoor):r.suhoor)+'" '+(times.auto?'disabled':'')+'></label><label>Iftar time<input type="time" id="s4-iftar" value="'+esc(times.auto?hhmm(times.iftar):r.iftar)+'" '+(times.auto?'disabled':'')+'></label>'+
      '<label class="s4-check"><input type="checkbox" id="s4-remind" '+(r.remind?'checked':'')+'> Remind me 30 minutes before Suhoor ends, and at Iftar</label>'+
      '<button type="button" class="primary" data-s4-action="save-ramadan-settings">Save timetable</button></div>'+
      calendar+
      '<div class="s4-daily-card"><div class="s4-section-head"><div><span class="eyebrow">'+(day===now?'TODAY · ':'EARLIER DAY · ')+esc(day)+'</span><h4>Daily check-in</h4></div></div>'+
      '<div class="s4-prayers">'+check('s4-fasted','Fast completed',log.fasted)+check('s4-missed','Fast missed',log.missed)+'</div>'+
      '<div class="s4-prayers">'+prayerNames.map(name=>'<label><input type="checkbox" data-s4-prayer="'+name+'" '+(log.prayers?.[name]?'checked':'')+'> '+name+'</label>').join('')+'</div>'+
      check('s4-taraweeh','Taraweeh completed',log.taraweeh)+check('s4-qiyam','Night prayer (Qiyam)',log.qiyam)+check('s4-charity','Gave charity',log.charity)+
      '<label class="s4-pages">'+(day===now?'Quran pages read today':'Quran pages read that day')+'<input type="number" id="s4-pages" min="0" max="604" step="1" value="'+Number(log.pages||0)+'"></label>'+
      '<button type="button" class="primary" data-s4-action="save-daily-log">Save progress</button></div>'+
      '<div class="s4-daily-card"><div class="s4-section-head"><div><span class="eyebrow">QURAN GOAL</span><h4>'+(goal.left?goal.left+' pages left today':'Today’s pages are done ✓')+'</h4><p>'+goal.done+' of '+goal.total+' pages · '+goal.target+' a day</p></div></div>'+
      '<div class="s4-progress"><span style="width:'+Math.min(100,goal.done/goal.total*100)+'%"></span></div>'+
      '<label class="s4-pages">Finish the Quran<select id="s4-khatmah">'+[1,2,3].map(x=>'<option value="'+x+'"'+(Number(r.khatmah)===x?' selected':'')+'>'+x+(x===1?' time':' times')+'</option>').join('')+'</select></label>'+
      '<div class="s4-actions"><button type="button" class="primary" data-s4-action="read-now">Read now</button></div></div>'+
      '<div class="s4-daily-card"><div class="s4-section-head"><div><span class="eyebrow">MAKE-UP FASTS</span><h4>'+(owed?owed+' to make up':'Nothing to make up')+'</h4><p>'+missed+' missed · '+Number(r.madeUp||0)+' made up</p></div></div><div class="s4-actions"><button type="button" class="secondary" data-s4-action="made-up" '+(owed?'':'disabled')+'>I made one up</button><button type="button" class="secondary" data-s4-action="undo-made-up" '+(r.madeUp?'':'disabled')+'>Undo</button></div></div>'+
      (iftarDuas()?'<details class="s4-daily-card"><summary>Duas for breaking the fast</summary>'+iftarDuas()+'<p class="s4-note">From Hisn al-Muslim, Invocations for breaking the fast.</p></details>':'')+
      '<p class="s4-note">These are personal records and stay on this device.</p>';
    countdown();
  }
  const clock = date => date.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
  async function readNow() {
    const r=read().ramadan, goal=quranGoal(r), page=(goal.done % 604)+1;
    status('Opening page '+page+'…');
    try {
      await window.QuranMushaf.load('hafs'); window.QuranMushaf.use('hafs');
      const surah=window.QuranMushaf.surahsOn(page)[0], ayah=window.QuranMushaf.firstAyah(page,surah);
      const button=document.createElement('button'); button.type='button'; button.hidden=true; button.dataset.surah=String(surah); button.dataset.ayah=String(ayah); document.body.append(button); button.click(); button.remove();
      status('');
    } catch (_) { status('Could not open page '+page+'. Open it from the Quran tab.', true); }
  }
  // Booked ahead on the phone so they arrive with the app closed.
  async function scheduleRamadan() {
    const r=read().ramadan, plugin=window.Capacitor?.Plugins?.LocalNotifications;
    if (!plugin) { if (r.remind) status('Saved. Reminders need the Android app.'); return; }
    try {
      await plugin.cancel({ notifications: Array.from({length:60},(_,i)=>({ id:75000+i })) });
      if (!r.remind || !r.startDate) return;
      let permission=await plugin.checkPermissions();
      if (permission.display!=='granted') permission=await plugin.requestPermissions();
      if (permission.display!=='granted') throw new Error('Notification permission was not granted.');
      const now=new Date(), notifications=[];
      for (let i=1;i<=30;i++) {
        const date=new Date(dateOf(r.startDate,i)+'T12:00:00'), t=timesFor(r,date);
        const soon=t.suhoor&&new Date(t.suhoor-30*60000);
        if (soon&&soon>now) notifications.push({ id:75000+(i-1)*2, title:'Suhoor ends soon', body:'Suhoor ends at '+clock(t.suhoor)+'.', schedule:{ at:soon, allowWhileIdle:true } });
        if (t.iftar&&t.iftar>now) notifications.push({ id:75001+(i-1)*2, title:'Iftar time', body:'It is time to break your fast ('+clock(t.iftar)+').', schedule:{ at:t.iftar, allowWhileIdle:true } });
      }
      if (notifications.length) await plugin.schedule({ notifications });
      status('Ramadan reminders are set. Your phone may deliver them a few minutes late.');
    } catch (error) { status('Could not set reminders: '+error.message, true); }
  }
  function renderCircles() {
    const data=read(), circle=currentCircle(data), host=$('#s4-circles-panel');
    const circleList=data.circles.map(c=>'<option value="'+esc(c.id)+'" '+(circle?.id===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('');
    host.innerHTML='<div class="s4-section-head"><div><span class="eyebrow">LEARN TOGETHER</span><h3>Study Circles</h3><p>Create a small Quran reading or memorisation group and track each member’s goals.</p></div><span class="s4-count">'+data.circles.length+' circles</span></div>'+
      '<form class="s4-create-form" id="s4-create-circle"><label>Circle name<input name="name" maxlength="60" required placeholder="e.g. Morning Quran Circle"></label><label>Your display name<input name="member" maxlength="40" required placeholder="Name shown to the group"></label><label>Weekly target (pages)<input name="goal" type="number" min="1" max="604" value="20" required></label><button class="primary" type="submit">Create circle</button></form>'+
      (circle?'<div class="s4-circle-tools"><label>Selected circle<select id="s4-circle-select">'+circleList+'</select></label></div>'+
      '<div class="s4-circle-card"><div class="s4-section-head"><div><span class="eyebrow">YOUR STUDY GROUP</span><h4>'+esc(circle.name)+'</h4><p>Reading goal: '+Number(circle.goal||20)+' pages per member each week</p></div><span class="s4-count">'+circle.members.length+' members</span></div>'+
      '<div class="s4-actions"><button type="button" class="primary" data-s4-action="share-circle">Share invite or update</button><button type="button" class="secondary" data-s4-action="share-summary">Share weekly summary</button></div>'+
      '<p class="s4-note">Send it to your group after you update. Members tap the link to get the changes. Circles are not live-synchronised.</p>'+
      khatmahHtml(circle)+
      '<h4>This week</h4><form id="s4-add-member" class="s4-inline-form"><label>Add member name<input name="member" maxlength="40" required placeholder="Member name"></label><button class="secondary" type="submit">Add member</button></form>'+
      '<div class="s4-member-list">'+circle.members.map((m,i)=>'<article class="s4-member"><div><b>'+esc(m.name)+(weekPages(m)>=Number(circle.goal||20)?' ✓':'')+'</b><small>'+weekPages(m)+' pages this week · '+Number(m.pages||0)+' in total · '+Number(m.ayahs||0)+' ayahs logged</small><div class="s4-progress"><span style="width:'+Math.min(100,weekPages(m)/Math.max(1,Number(circle.goal||20))*100)+'%"></span></div></div><div class="s4-member-actions"><input type="number" min="1" max="604" value="1" aria-label="Progress amount" data-s4-amount="'+i+'"><button type="button" class="secondary" data-s4-action="add-pages" data-member="'+i+'">+ Pages</button><button type="button" class="secondary" data-s4-action="add-ayahs" data-member="'+i+'">+ Ayahs</button><button type="button" class="secondary" data-s4-action="remove-member" data-member="'+i+'" aria-label="Remove '+esc(m.name)+'">✕</button></div></article>').join('')+'</div>'+
      '<details class="s4-invite"><summary>Manage circle</summary><form id="s4-edit-circle" class="s4-inline-form"><label>Circle name<input name="name" maxlength="60" required value="'+esc(circle.name)+'"></label><label>Weekly target (pages)<input name="goal" type="number" min="1" max="604" required value="'+Number(circle.goal||20)+'"></label><button class="secondary" type="submit">Save changes</button></form><div class="s4-actions"><button type="button" class="secondary" data-s4-action="export-circle">Copy circle code</button><button type="button" class="secondary" data-s4-action="delete-circle">Delete this circle</button></div></details></div>':
      '<div class="s4-empty">You have not created a study circle yet. Create one above, or paste a link your group sent you below.</div>')+
      '<div class="s4-invite"><b>Join or update from a link</b><textarea id="s4-import-data" rows="3" placeholder="Paste the link or code your group sent"></textarea><div class="s4-actions"><button type="button" class="secondary" data-s4-action="import-circle">Import shared circle</button></div></div>'+
      '<p class="s4-note">No accounts and no server: your circles stay on your devices.</p>';
  }
  function khatmahHtml(circle) {
    const k=cleanKhatmah(circle.khatmah), done=Object.values(k.juz).filter(x=>x.done).length;
    const names=circle.members.map(m=>m.name);
    return '<div class="s4-daily-card"><div class="s4-section-head"><div><span class="eyebrow">GROUP KHATMAH · ROUND '+k.round+'</span><h4>'+done+' of 30 Juz done</h4><p>Give each Juz to a member, then tick it when read.</p></div></div><div class="s4-progress"><span style="width:'+(done/30*100)+'%"></span></div>'+
      (done===30?'<p class="s4-lastten">Khatmah complete. May Allah accept it from all of you.</p><div class="s4-actions"><button type="button" class="primary" data-s4-action="new-khatmah">Start the next Khatmah</button></div>':'<div class="s4-actions"><button type="button" class="secondary" data-s4-action="share-juz">Share out the free Juz evenly</button></div>')+
      '<div class="s4-juz-list">'+Array.from({length:30},(_,i)=>{const n=i+1,item=k.juz[n]||{by:'',done:false};
        const options=item.by&&!names.includes(item.by)?[...names,item.by]:names;
        return '<div class="s4-juz'+(item.done?' done':'')+'"><b>Juz '+n+'</b><select data-s4-juz="'+n+'" aria-label="Who reads Juz '+n+'"><option value="">Free</option>'+options.map(name=>'<option value="'+esc(name)+'"'+(name===item.by?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select><label><input type="checkbox" data-s4-juz-done="'+n+'" '+(item.done?'checked':'')+(item.by?'':' disabled')+' aria-label="Juz '+n+' read"> Read</label></div>';}).join('')+'</div></div>';
  }
  function setJuz(circle, n, change) {
    const k=cleanKhatmah(circle.khatmah);
    k.juz[n]={ by:'', done:false, ...k.juz[n], ...change, at:Date.now() };
    circle.khatmah=k;
  }
  const APP_URL='https://qeelson.github.io/Quran-Video-Studio/';
  const circleLink = circle => APP_URL+'#circle='+encodeURIComponent(exportCircle(circle));
  async function shareText(text) {
    try { if (window.Capacitor?.Plugins?.Share) { await window.Capacitor.Plugins.Share.share({ text }); return; } if (navigator.share) { await navigator.share({ text }); return; } }
    catch (error) { if (error?.name==='AbortError') return; }
    const field=$('#s4-import-data'); if (field) { field.value=text; field.focus(); field.select(); }
    try { await navigator.clipboard.writeText(text); status('Copied. Paste it into your WhatsApp group.'); }
    catch (_) { status('Copy the text in the box and send it to your group.'); }
  }
  function summary(circle) {
    const k=cleanKhatmah(circle.khatmah), done=Object.values(k.juz).filter(x=>x.done).length, goal=Number(circle.goal||20);
    return circle.name+' · this week\n'+circle.members.map(m=>(weekPages(m)>=goal?'✅ ':'▫️ ')+m.name+': '+weekPages(m)+'/'+goal+' pages').join('\n')+'\nKhatmah '+k.round+': '+done+'/30 Juz done';
  }
  // A link sent by the group opens the app with the circle in the address.
  async function openLink() {
    if (!location.hash.startsWith('#circle=')) return;
    const link=location.href;
    history.replaceState(null,'',location.pathname+location.search);
    document.querySelector('[data-go="stage4"]')?.click();
    setTab('circles');
    try { const circle=decode(link); if (await QuranAsk('Add or update the study circle “'+circle.name+'” on this device?','','Add')) { importCircle(link); setTab('circles'); } }
    catch (error) { status(error.message||'That circle link could not be read.', true); }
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
  function decode(text) {
    let code=String(text).trim();
    const at=code.indexOf('#circle=');
    if (at>=0) code=decodeURIComponent(code.slice(at+8).split(/\s/)[0]);
    const payload=JSON.parse(decodeURIComponent(escape(atob(code))));
    if(payload.type!=='quran-studio-study-circle'||!payload.circle?.id||!payload.circle?.name||!Array.isArray(payload.circle.members)) throw new Error('This is not a valid Quran Studio circle share code.');
    return payload.circle;
  }
  function importCircle(code) {
    const incoming=decode(code), data=read(), index=data.circles.findIndex(c=>c.id===incoming.id);
    const merged=mergeCircle(data.circles[index],incoming); if(index>=0) data.circles[index]=merged; else data.circles.push(merged);
    data.selectedCircle=merged.id; save(data); render(); status('Study circle imported on this device.');
  }
  function onSubmit(event) {
    if(event.target.id==='s4-create-circle') {
      event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')||'').trim(),member=String(form.get('member')||'').trim(),goal=Number(form.get('goal')||20);
      if(!name||!member||!Number.isInteger(goal)||goal<1||goal>604)return status('Enter a circle name, member name and valid weekly page goal.',true);
      const data=read(),circle={id:'circle-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name,goal,members:[{name:member,pages:0,ayahs:0}],createdAt:Date.now()};
      data.circles.push(circle);data.selectedCircle=circle.id;save(data);render();setTab('circles');status('Study circle created.');
    }
    if(event.target.id==='s4-edit-circle') {
      event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')||'').trim(),goal=Number(form.get('goal'));
      if(!name||!Number.isInteger(goal)||goal<1||goal>604)return status('Enter a circle name and a target from 1 to 604.',true);
      const data=read(),circle=currentCircle(data);if(!circle)return;Object.assign(circle,{name,goal,settingsAt:Date.now()});save(data);render();setTab('circles');status('Circle updated.');return;
    }
    if(event.target.id==='s4-add-member') {
      event.preventDefault();const name=String(new FormData(event.target).get('member')||'').trim();if(!name)return;
      const data=read(),circle=currentCircle(data);if(!circle)return;
      if(circle.members.some(m=>lower(m.name)===lower(name)))return status('That name is already in the circle.',true);
      circle.members.push({name,pages:0,ayahs:0,added:Date.now()});save(data);render();setTab('circles');status('Member added.');
    }
  }
  function onChange(event) {
    const el=event.target;
    if(el.id==='s4-circle-select'){const data=read();data.selectedCircle=el.value;save(data);render();setTab('circles');return;}
    if(el.matches('[data-s4-juz],[data-s4-juz-done]')){
      const data=read(),circle=currentCircle(data);if(!circle)return;
      if(el.dataset.s4Juz)setJuz(circle,el.dataset.s4Juz,{by:el.value,done:false});else setJuz(circle,el.dataset.s4JuzDone,{done:el.checked});
      save(data);renderCircles();return;
    }
    if(el.id==='s4-khatmah'){const data=read();data.ramadan.khatmah=Number(el.value);save(data);renderRamadan();return;}
    if(el.id==='s4-auto'){const data=read();data.ramadan.auto=el.checked;save(data);renderRamadan();scheduleRamadan();return;}
    // A fast is either completed or missed, never both.
    if(el.id==='s4-fasted'&&el.checked)$('#s4-missed').checked=false;
    if(el.id==='s4-missed'&&el.checked)$('#s4-fasted').checked=false;
    if(el.matches('[data-s4-prayer],#s4-fasted,#s4-missed,#s4-taraweeh,#s4-qiyam,#s4-charity,#s4-pages')) { if(saveDay()) renderRamadan(); }
  }
  function saveDay() {
    const pages=Number($('#s4-pages').value);
    if(!Number.isInteger(pages)||pages<0||pages>604){status('Enter a whole number of pages from 0 to 604.',true);return false;}
    const data=read(),day=chosenDay&&chosenDay<=today()?chosenDay:today(),log=logFor(data,day);
    for(const name of ['fasted','missed','taraweeh','qiyam','charity'])log[name]=$('#s4-'+name).checked;
    log.prayers={};document.querySelectorAll('[data-s4-prayer]').forEach(x=>log.prayers[x.dataset.s4Prayer]=x.checked);log.pages=pages;
    data.ramadan.logs[day]=log;save(data);return true;
  }
  async function onClick(event) {
    const tab=event.target.closest('[data-s4-tab]');if(tab){setTab(tab.dataset.s4Tab);return;}
    const dayButton=event.target.closest('[data-s4-day]');if(dayButton){chosenDay=dayButton.dataset.s4Day;renderRamadan();return;}
    const button=event.target.closest('[data-s4-action]');if(!button)return;
    const action=button.dataset.s4Action,data=read(),circle=currentCircle(data);
    if(action==='save-ramadan-settings'){
      const r=data.ramadan;r.startDate=$('#s4-start-date').value;r.auto=$('#s4-auto').checked;r.remind=$('#s4-remind').checked;
      if(!$('#s4-suhoor').disabled){r.suhoor=$('#s4-suhoor').value;r.iftar=$('#s4-iftar').value;}
      chosenDay=null;save(data);renderRamadan();status('Ramadan timetable saved.');scheduleRamadan();
    } else if(action==='save-daily-log'){
      if(saveDay()){renderRamadan();status('Progress saved.');}
    } else if(action==='read-now'){ readNow();
    } else if(action==='made-up'||action==='undo-made-up'){
      data.ramadan.madeUp=Math.max(0,Number(data.ramadan.madeUp||0)+(action==='made-up'?1:-1));save(data);renderRamadan();
    } else if(!circle&&action!=='import-circle'){ return;
    } else if(action==='share-circle'){ shareText('Join or update our Quran circle “'+circle.name+'”:\n'+circleLink(circle));
    } else if(action==='share-summary'){ shareText(summary(circle));
    } else if(action==='export-circle'){
      const code=exportCircle(circle),field=$('#s4-import-data');field.value=code;field.focus();field.select();if(navigator.clipboard?.writeText)navigator.clipboard.writeText(code).then(()=>status('Circle share code copied.')).catch(()=>status('Share code is ready in the text box; copy it manually.'));else status('Share code is ready in the text box; copy it manually.');
    } else if(action==='import-circle'){
      try{importCircle($('#s4-import-data').value);setTab('circles');}catch(error){status(error.message||'Could not import that circle.',true);}
    } else if(action==='share-juz'){
      const k=cleanKhatmah(circle.khatmah);if(!circle.members.length)return status('Add members first.',true);
      let turn=0;for(let n=1;n<=30;n++)if(!k.juz[n]?.by){setJuz(circle,n,{by:circle.members[turn++%circle.members.length].name,done:false});}
      save(data);renderCircles();status(turn?'Juz shared out.':'Every Juz already has a reader.');
    } else if(action==='new-khatmah'){
      circle.khatmah={round:cleanKhatmah(circle.khatmah).round+1,juz:{}};save(data);renderCircles();
    } else if(action==='add-pages'||action==='add-ayahs'){
      const index=Number(button.dataset.member),member=circle.members[index];if(!member)return;
      const field=action==='add-pages'?'pages':'ayahs',amount=Number(button.parentElement.querySelector('[data-s4-amount]')?.value||1);
      if(!Number.isInteger(amount)||amount<1||amount>604)return status('Enter a whole number from 1 to 604.',true);
      member[field]=Number(member[field]||0)+amount;if(field==='pages'){member.weekPages=weekPages(member)+amount;member.week=weekStart();}save(data);renderCircles();status('Member progress updated.');
    } else if(action==='remove-member'){
      const member=circle.members[Number(button.dataset.member)];if(!member||!await QuranAsk('Remove '+member.name+' from this circle?','','Remove'))return;
      circle.removed={...(circle.removed||{}),[lower(member.name)]:Date.now()};circle.members=circle.members.filter(m=>m!==member);
      for(const [n,item] of Object.entries(cleanKhatmah(circle.khatmah).juz))if(item.by===member.name&&!item.done)setJuz(circle,n,{by:''});
      save(data);renderCircles();status('Member removed.');
    } else if(action==='delete-circle'){
      if(!await QuranAsk('Delete “'+circle.name+'” from this device?','','Delete'))return;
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
    setInterval(()=>{if(document.body.dataset.view==='stage4')countdown();},30000);
    window.addEventListener('hashchange',openLink);
    // Wait until the rest of the app is ready before following a shared link.
    setTimeout(openLink,300);
    if(read().ramadan.remind)scheduleRamadan();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();