// Backup and restore: progress, records, favourites and settings as one file the user keeps.
(function(){
  const view=document.querySelector('#profile-view');
  if(!view)return;
  const TYPE='quran-studio-backup';
  // Downloaded audio is only saved when it is ticked, in the large backup below.
  const KEYS=['quranStudioProfile','quranStudioTheme','quranStudioPageColour','quranStudioPageColour2','quranStudioPreferences','quranStudioSession',
    'quranStudioStage2','quranStudioNotify','quranStudioStage3','quranStudioStage4','quranStudioReadingStreak','quranStudioZakat',
    'quranStudioAzkarPreferences','quranStudioAzkarProgress','quranStudioAzkarFavourites','quranStudioAzkarLast',
    'quranStudioDuaFavourites','quranStudioAyahMarks','quranStudioPageMarks','quranStudioReadyTimings','qsAccess.people','quranStudioReciterFavourites','quranStudioReciterRecent','quranStudioDuaRecent','quranStudioDuaArabicSize',
    'quran-studio-azkar-studio-settings','quran-studio-dua-studio-settings'];
  const allowed=key=>KEYS.includes(key)||key.startsWith('quran-studio-timings-v2-')||key.startsWith('quran-studio-lines-v1-');

  const grid=view.querySelector('#app-grid');
  grid.insertAdjacentHTML('beforeend','<button type="button" id="backup-toggle" aria-expanded="false" aria-controls="backup-panel"><svg aria-hidden="true"><use href="#i-download"/></svg><span><b>Backup</b><small>Save or restore</small></span></button>');
  view.insertAdjacentHTML('beforeend',`<dialog class="sleep-timer-dialog tile-dialog" id="backup-panel" aria-labelledby="backup-title"><div class="sleep-timer-panel">
      <div class="sleep-timer-heading"><div><span class="eyebrow">YOUR DATA</span><h3 id="backup-title">Backup and restore</h3></div><button type="button" class="tile-close" aria-label="Close">✕</button></div>
      <p class="hint">Save your Hifz progress, reading plan, Ramadan records, circles, bookmarks, favourites, ayah marks and settings to a file. Keep it somewhere safe, or use it to move to a new phone. In the Android app you can also tick your downloads and media.</p>
      <div class="timing-toolbar"><button type="button" class="secondary" id="backup-save">Save backup</button><button type="button" class="secondary" id="backup-restore">Restore from file</button><button type="button" class="secondary" id="backup-share" hidden>Share a reciter</button></div>
      <input type="file" id="backup-file" multiple>
      <div id="backup-choose" class="backup-choose" hidden></div>
      <p class="hint" id="backup-status" role="status"></p>
    </div></dialog>`);
  const $=selector=>view.querySelector(selector);
  const status=message=>{$('#backup-status').textContent=message};
  const RESTORED='quranStudioRestored';
  const toggle=$('#backup-toggle'),panel=$('#backup-panel');
  const openBackup=open=>{if(open)panel.querySelector('#backup-share').hidden=!window.Capacitor?.isNativePlatform?.();if(open&&!panel.open)panel.showModal();if(!open&&panel.open)panel.close();toggle.setAttribute('aria-expanded',String(panel.open))};
  toggle.addEventListener('click',()=>openBackup(true));
  panel.querySelector('.tile-close').addEventListener('click',()=>openBackup(false));
  panel.addEventListener('click',event=>{if(event.target===panel)openBackup(false)});
  panel.addEventListener('close',()=>toggle.setAttribute('aria-expanded','false'));
  document.addEventListener('viewchange',event=>{if(event.detail!=='profile')openBackup(false)});

  function collect(){
    const data={};
    for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(allowed(key))data[key]=localStorage.getItem(key)}
    return data;
  }

  async function saveSmall(){
    try{
      const now=new Date(),two=n=>String(n).padStart(2,'0');
      const name=`quran-studio-backup-${now.getFullYear()}-${two(now.getMonth()+1)}-${two(now.getDate())}.json`;
      const blob=new Blob([JSON.stringify({type:TYPE,version:1,savedAt:now.toISOString(),data:collect()})],{type:'application/json'});
      if(window.Capacitor?.isNativePlatform?.()){
        await saveToAndroidDownloads(blob,name);
        status(`Saved to Downloads/Quran Studio as ${name}.`);
      }else{
        const url=URL.createObjectURL(blob),link=document.createElement('a');
        link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
        status(`Download started: ${name}. Check your Downloads folder.`);
      }
    }catch(error){status('Could not save the backup. '+(error.message||''))}
  }

  /* ---------- the large backup: chosen downloads and media (Android app) ---------- */
  // A part is MAGIC, then for each item: header length (4 bytes), header (JSON), the file's bytes.
  const MAGIC='QSBACKUP1\n',PART_LIMIT=100*1048576,TEXT_CACHE='quran-studio-text';
  const PACKS='quranStudioOfflinePacks',RECITERS='quranStudioOfflineReciters';
  const MEDIA=[['backgrounds','Saved backgrounds',['footage','background-image']],['videos','Videos you made',['export']]];
  const json=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch(_){return fallback}};
  const size=bytes=>bytes>=1073741824?(bytes/1073741824).toFixed(1)+' GB':bytes>=1048576?Math.round(bytes/1048576)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';
  const native=()=>!!window.Capacitor?.isNativePlatform?.();
  const chooser=$('#backup-choose');
  let working=false;
  async function choices(){
    const items=await QuranLocalStore.all(),found=[],meta=json(RECITERS,[]);
    for(const id of Object.keys(json(PACKS,{}))){
      const records=items.filter(item=>item.kind==='stage3-audio'&&item.reciter===id);
      if(!records.length)continue;
      const name=window.QuranData?.availableReciters.find(r=>r.id===id)?.name||meta.find(r=>r.id===id)?.name||id;
      const surahs=Object.keys(json(PACKS,{})[id]).length;
      found.push({key:'reciter:'+id,label:name+' · '+surahs+(surahs===1?' Surah':' Surahs'),bytes:records.reduce((n,r)=>n+(r.blob?.size||0),0),reciter:id});
    }
    for(const [key,label,kinds] of MEDIA){
      const records=items.filter(item=>kinds.includes(item.kind)&&item.blob);
      if(records.length)found.push({key,label:label+' · '+records.length,bytes:records.reduce((n,r)=>n+r.blob.size,0),kinds});
    }
    return found;
  }
  function row(value,label,note,checked,disabled){
    const box=Object.assign(document.createElement('input'),{type:'checkbox',value,checked,disabled});
    const line=document.createElement('label'),text=document.createElement('span'),small=document.createElement('small');
    text.textContent=label;small.textContent=note;line.append(box,text,small);return line;
  }
  // share: only reciters, with nothing personal, to give to someone else.
  async function showChoices(share=false){
    const found=(await choices()).filter(c=>!share||c.reciter);
    if(!found.length){chooser.hidden=true;if(!share)return saveSmall();status('Download a reciter first, then you can share it.');return}
    const yes=Object.assign(document.createElement('button'),{type:'button',className:'primary',textContent:'Yes, continue'});
    chooser.replaceChildren(...(share?[]:[row('settings','Progress, settings and marks','very small',true,true)]),...found.map(c=>row(c.key,c.label,size(c.bytes),false,false)),yes);
    chooser.hidden=false;status(share?'Tick the reciters to share. Your progress and records are not included.':'Tick what you want to save.');
    yes.onclick=async()=>{
      const ticked=new Set([...chooser.querySelectorAll('input:checked')].map(box=>box.value));
      const chosen=found.filter(c=>ticked.has(c.key));
      if(!chosen.length){if(share){status('Tick a reciter first.');return}chooser.hidden=true;return saveSmall()}
      const bytes=chosen.reduce((n,c)=>n+c.bytes,0);
      let free=null;
      try{free=Number((await window.Capacitor.Plugins.Downloads.freeSpace()).bytes)}catch(_){}
      if(free!==null&&free<bytes*1.05){status((share?'These files need ':'This backup needs ')+size(bytes)+', but only '+size(free)+' is free. Untick something or free some space.');return}
      if(!await QuranAsk((share?'These files need ':'This backup needs ')+size(bytes)+' of free space. Save?',(free===null?'':size(free)+' is free on this phone. ')+'It goes to Downloads → Quran Studio. Keep the app open until it finishes.','Save'))return;
      chooser.hidden=true;await saveLarge(chosen,share);
    };
  }
  // Everything to be written, as headers with the file that follows each one.
  // One reciter's marks and timings, and nothing else from this phone.
  const SHARED_MAPS=['quranStudioAyahMarks','quranStudioPageMarks','quranStudioReadyTimings'];
  const isTimingKey=(key,id)=>(key.startsWith('quran-studio-timings-v2-')||key.startsWith('quran-studio-lines-v1-'))&&key.endsWith('-'+id);
  function reciterMarks(id){
    const maps={},keys={};
    for(const name of SHARED_MAPS)maps[name]=Object.fromEntries(Object.entries(json(name,{})).filter(([key])=>key.startsWith(id+'|')));
    for(const [key,value] of Object.entries(collect()))if(isTimingKey(key,id))keys[key]=value;
    return {type:'marks',reciter:id,maps,keys};
  }
  // Added beside what the receiver has; their own marks win.
  function addMarks({reciter,maps,keys}){
    for(const name of SHARED_MAPS){
      const incoming=Object.fromEntries(Object.entries(maps?.[name]||{}).filter(([key])=>key.startsWith(reciter+'|')));
      if(Object.keys(incoming).length)localStorage.setItem(name,JSON.stringify({...incoming,...json(name,{})}));
    }
    for(const [key,value] of Object.entries(keys||{}))if(isTimingKey(key,reciter)&&typeof value==='string'&&localStorage.getItem(key)===null)localStorage.setItem(key,value);
  }
  async function entriesFor(chosen,share){
    const entries=share?[]:[{header:{type:'settings',data:collect()},blob:null}];
    const items=await QuranLocalStore.all(),packs=json(PACKS,{}),meta=json(RECITERS,[]);
    const texts=new Set();
    for(const choice of chosen){
      const records=choice.reciter?items.filter(r=>r.kind==='stage3-audio'&&r.reciter===choice.reciter):items.filter(r=>choice.kinds.includes(r.kind)&&r.blob);
      for(const record of records){const {blob,...rest}=record;entries.push({header:{type:'record',record:rest,mime:blob?.type||''},blob:blob||null})}
      if(!choice.reciter)continue;
      if(share)entries.push({header:reciterMarks(choice.reciter),blob:null});
      const info=window.QuranData?.availableReciters.find(r=>r.id===choice.reciter)||meta.find(r=>r.id===choice.reciter)||null;
      entries.push({header:{type:'pack',reciter:choice.reciter,surahs:packs[choice.reciter],meta:info},blob:null});
      const edition=window.QuranData?.textEditionForReciter(choice.reciter);
      if(edition)for(const surah of Object.keys(packs[choice.reciter]))texts.add('quran-text/surah-pages-'+edition+'-'+surah);
    }
    if(texts.size)texts.add('quran-text/surahs');
    const store=texts.size?await caches.open(TEXT_CACHE):null;
    for(const path of texts){const hit=await store.match('./'+path);if(hit)entries.push({header:{type:'text',path},blob:await hit.blob()})}
    return entries;
  }
  async function saveLarge(chosen,share){
    if(working)return;working=true;
    const buttons=[$('#backup-save'),$('#backup-restore'),$('#backup-share')];buttons.forEach(b=>b.disabled=true);
    let lock=null;
    try{
      try{lock=await navigator.wakeLock?.request('screen')}catch(_){}
      status(share?'Preparing the files…':'Preparing the backup…');
      const parts=[[]];let held=0;
      for(const entry of await entriesFor(chosen,share)){
        const length=entry.blob?.size||0;
        if(held&&held+length>PART_LIMIT){parts.push([]);held=0}
        parts.at(-1).push(entry);held+=length;
      }
      const now=new Date(),two=n=>String(n).padStart(2,'0');
      const stamp=now.getFullYear()+'-'+two(now.getMonth()+1)+'-'+two(now.getDate())+'-'+two(now.getHours())+two(now.getMinutes());
      for(let i=0;i<parts.length;i++){
        const pieces=[MAGIC],add=(header,blob)=>{const bytes=new TextEncoder().encode(JSON.stringify(header));const length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,bytes.length);pieces.push(length,bytes);if(blob)pieces.push(blob)};
        add({type:'part',id:stamp,part:i+1,of:parts.length,share},null);
        for(const entry of parts[i])add({...entry.header,size:entry.blob?.size||0},entry.blob);
        const name='quran-studio-'+(share?'reciter-':'backup-')+stamp+(parts.length>1?'-part-'+(i+1)+'-of-'+parts.length:'')+'.qsbackup';
        await saveToAndroidDownloads(new Blob(pieces,{type:'application/octet-stream'}),name,percent=>status('Saving '+Math.floor((i*100+percent)/parts.length)+'%'+(parts.length>1?' · file '+(i+1)+' of '+parts.length:'')));
      }
      status('Saved to Downloads/Quran Studio: '+(parts.length>1?parts.length+(share?' files. Send all of them.':' files. Keep them together.'):share?'one file. Send it with Quick Share, Xender, Bluetooth or a cable.':'one file.'));
    }catch(error){status('Could not finish saving. Check the free space and try again. '+(error.message||''))}
    finally{working=false;buttons.forEach(b=>b.disabled=false);try{await lock?.release()}catch(_){}}
  }
  // Reads only the headers; each file stays on disk until it is restored.
  async function readPart(file){
    if(await file.slice(0,MAGIC.length).text()!==MAGIC)throw new Error('not a backup');
    const entries=[];let at=MAGIC.length;
    while(at<file.size){
      const length=new DataView(await file.slice(at,at+4).arrayBuffer()).getUint32(0);at+=4;
      if(length>5*1048576||at+length>file.size)throw new Error('damaged');
      const header=JSON.parse(await file.slice(at,at+length).text());at+=length;
      const bytes=header.size||0;
      if(at+bytes>file.size)throw new Error('damaged');
      entries.push({header,file,at});at+=bytes;
    }
    if(entries[0]?.header.type!=='part')throw new Error('damaged');
    return entries;
  }
  async function restoreLarge(files){
    let parts;
    status('Checking the backup…');
    try{parts=await Promise.all(files.map(readPart))}catch(_){status('A file is not a complete Quran Studio backup. Nothing was changed.');return}
    const first=parts[0][0].header,have=new Set(parts.filter(p=>p[0].header.id===first.id).map(p=>p[0].header.part));
    if(have.size!==parts.length){status('Choose the files of one set only. Nothing was changed.');return}
    if(have.size!==first.of){status('There are '+first.of+' files in this set and you chose '+have.size+'. Select them all together. Nothing was changed.');return}
    const share=first.share===true;
    if(!await QuranAsk(share?'Add this reciter?':'Restore this backup?',share?'The downloaded recitation is added to your app. Your progress and settings stay as they are.':'Your progress and settings will be replaced by the ones in the backup. Downloads and media are added to what is already here.',share?'Add':'Restore'))return;
    document.dispatchEvent(new CustomEvent('quran:inline-play'));
    working=true;
    try{
      let entries=parts.flatMap(p=>p.slice(1)),done=0,settings=null;
      // Shared files may only bring recitations, their text and their marks.
      if(share)entries=entries.filter(({header})=>header.type==='record'?header.record?.kind==='stage3-audio':['pack','text','marks'].includes(header.type));
      const store=await caches.open(TEXT_CACHE),packs=[];
      for(const {header,file,at} of entries){
        const slice=()=>file.slice(at,at+header.size);
        if(header.type==='record'){
          const blob=header.size?new Blob([await slice().arrayBuffer()],{type:header.mime}):null;
          await QuranLocalStore.put({...header.record,blob},{silent:true});
        }else if(header.type==='text'&&/^quran-text\/[\w-]+$/.test(header.path))await store.put('./'+header.path,new Response(await slice().text()));
        else if(header.type==='pack')packs.push(header);
        else if(header.type==='marks')addMarks(header);
        else if(header.type==='settings')settings=header.data;
        status('Restoring '+Math.floor(++done/entries.length*100)+'%');
      }
      // A download is listed only once all its files are back.
      const all=json(PACKS,{});let meta=json(RECITERS,[]);
      for(const pack of packs){
        all[pack.reciter]={...all[pack.reciter],...pack.surahs};
        if(pack.meta&&!(share&&meta.some(r=>r.id===pack.reciter)))meta=[...meta.filter(r=>r.id!==pack.reciter),pack.meta];
      }
      localStorage.setItem(PACKS,JSON.stringify(all));localStorage.setItem(RECITERS,JSON.stringify(meta));
      for(const [key,value] of Object.entries(settings||{}))if(allowed(key)&&typeof value==='string')localStorage.setItem(key,value);
      try{sessionStorage.setItem(RESTORED,share?'share':'1')}catch(_){}
      location.reload();
    }catch(error){status('Could not finish restoring. Check the free space and try again. '+(error.message||''))}
    finally{working=false}
  }
  $('#backup-share').addEventListener('click',()=>showChoices(true).catch(error=>status('Could not prepare the files. '+(error.message||''))));
  $('#backup-save').addEventListener('click',()=>{if(!native())return saveSmall();showChoices().catch(error=>status('Could not prepare the backup. '+(error.message||'')))});

  $('#backup-restore').addEventListener('click',()=>$('#backup-file').click());
  $('#backup-file').addEventListener('change',async event=>{
    const files=[...event.target.files];event.target.value='';
    const file=files[0];
    if(!file||working)return;
    chooser.hidden=true;
    if(files.some(one=>one.name.endsWith('.qsbackup'))||await file.slice(0,9).text()==='QSBACKUP1')return restoreLarge(files);
    let backup,entries;
    try{
      if(file.size>20*1048576)throw new Error();
      backup=JSON.parse(await file.text());
      if(backup?.type!==TYPE||backup.version!==1)throw new Error();
      entries=Object.entries(backup.data||{}).filter(([key,value])=>allowed(key)&&typeof value==='string');
      if(!entries.length)throw new Error();
    }catch(_){status('That file is not a Quran Studio backup. Nothing was changed.');return}
    const saved=new Date(backup.savedAt),when=Number.isNaN(saved.getTime())?'':` saved on ${saved.toLocaleDateString()}`;
    if(!await QuranAsk(`Restore the backup${when}?`,'Your progress, records and settings on this device will be replaced by the ones in the file.','Restore'))return;
    // Stop playback first so it cannot write its old position over the restored one.
    document.dispatchEvent(new CustomEvent('quran:inline-play'));
    const before=collect();
    const write=list=>{Object.keys(collect()).forEach(key=>localStorage.removeItem(key));list.forEach(([key,value])=>localStorage.setItem(key,value))};
    try{write(entries)}
    catch(_){try{write(Object.entries(before))}catch(__){}status('This device could not store the backup. Your data was not replaced.');return}
    try{sessionStorage.setItem(RESTORED,'1')}catch(_){}
    location.reload();
  });

  let restored=false;
  try{restored=sessionStorage.getItem(RESTORED);sessionStorage.removeItem(RESTORED)}catch(_){}
  if(restored){
    openBackup(true);
    status(restored==='share'?'Reciter added. It is in your downloads.':'Backup restored. If you use reminders, turn them on again on this device.');
    show('profile');
  }
})();
