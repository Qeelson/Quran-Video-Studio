// Backup and restore: progress, records, favourites and settings as one file the user keeps.
(function(){
  const view=document.querySelector('#profile-view');
  if(!view)return;
  const TYPE='quran-studio-backup';
  // Downloaded Quran text and audio are tied to this device, so their lists are not backed up.
  const KEYS=['quranStudioProfile','quranStudioTheme','quranStudioPageColour','quranStudioPageColour2','quranStudioPreferences','quranStudioSession',
    'quranStudioStage2','quranStudioNotify','quranStudioStage3','quranStudioStage4','quranStudioReadingStreak','quranStudioTasbih',
    'quranStudioAzkarPreferences','quranStudioAzkarProgress','quranStudioAzkarFavourites','quranStudioAzkarLast',
    'quranStudioDuaFavourites','qsAccess.people','quranStudioReciterFavourites','quranStudioReciterRecent','quranStudioDuaRecent','quranStudioDuaArabicSize',
    'quran-studio-azkar-studio-settings','quran-studio-dua-studio-settings'];
  const allowed=key=>KEYS.includes(key)||key.startsWith('quran-studio-timings-v2-')||key.startsWith('quran-studio-lines-v1-');

  const grid=view.querySelector('.quick-grid');
  grid.insertAdjacentHTML('beforeend','<button type="button" id="backup-toggle" aria-expanded="false" aria-controls="backup-panel"><svg aria-hidden="true"><use href="#i-download"/></svg><span><b>Backup</b><small>Save or restore</small></span></button>');
  view.insertAdjacentHTML('beforeend',`<dialog class="sleep-timer-dialog tile-dialog" id="backup-panel" aria-labelledby="backup-title"><div class="sleep-timer-panel">
      <div class="sleep-timer-heading"><div><span class="eyebrow">YOUR DATA</span><h3 id="backup-title">Backup and restore</h3></div><button type="button" class="tile-close" aria-label="Close">✕</button></div>
      <p class="hint">Save your Hifz progress, reading plan, Ramadan records, circles, bookmarks, favourites and settings to a file. Keep it somewhere safe, or use it to move to a new phone. Videos, backgrounds and downloads are not included.</p>
      <div class="timing-toolbar"><button type="button" class="secondary" id="backup-save">Save backup</button><button type="button" class="secondary" id="backup-restore">Restore from file</button></div>
      <input type="file" id="backup-file" accept=".json,application/json">
      <p class="hint" id="backup-status" role="status"></p>
    </div></dialog>`);
  const $=selector=>view.querySelector(selector);
  const status=message=>{$('#backup-status').textContent=message};
  const RESTORED='quranStudioRestored';
  const toggle=$('#backup-toggle'),panel=$('#backup-panel');
  const openBackup=open=>{if(open&&!panel.open)panel.showModal();if(!open&&panel.open)panel.close();toggle.setAttribute('aria-expanded',String(panel.open))};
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

  $('#backup-save').addEventListener('click',async()=>{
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
  });

  $('#backup-restore').addEventListener('click',()=>$('#backup-file').click());
  $('#backup-file').addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';
    if(!file)return;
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
  try{restored=sessionStorage.getItem(RESTORED)==='1';sessionStorage.removeItem(RESTORED)}catch(_){}
  if(restored){
    openBackup(true);
    status('Backup restored. If you use reminders, turn them on again on this device.');
    show('profile');
  }
})();
