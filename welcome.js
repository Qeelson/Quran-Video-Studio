// Offers downloads when they are useful: on first opening, in the Mushaf, and beside a reciter. Every step can be skipped.
(function(){
  if(!window.QuranDownloads)return;
  const get=key=>{try{return localStorage.getItem(key)}catch(_){return '1'}};
  const set=key=>{try{localStorage.setItem(key,'1')}catch(_){}};
  const busy=()=>window.QuranDownloads.busy();
  const size=bytes=>bytes>=1e9?(bytes/1e9).toFixed(1)+' GB':Math.round(bytes/1e6)+' MB';

  const dialog=document.createElement('dialog');
  dialog.className='sleep-timer-dialog welcome-dialog';
  dialog.setAttribute('aria-labelledby','welcome-title');
  document.body.append(dialog);
  const bar=document.createElement('div');
  bar.className='download-bar hidden';
  bar.innerHTML='<p role="status"></p><div></div>';
  document.body.append(bar);

  const button=(text,kind,action)=>{const el=document.createElement('button');el.type='button';el.className=kind;el.textContent=text;el.addEventListener('click',action);return el};
  function show(title,text,buttons,extra){
    dialog.innerHTML='<div class="sleep-timer-panel"><span class="eyebrow">USE WITHOUT INTERNET</span><h3 id="welcome-title"></h3><p></p><div class="welcome-extra"></div><div class="welcome-actions"></div></div>';
    dialog.querySelector('h3').textContent=title;
    dialog.querySelector('p').textContent=text;
    if(extra)dialog.querySelector('.welcome-extra').append(...extra);
    dialog.querySelector('.welcome-actions').append(...buttons);
    if(!dialog.open)dialog.showModal();
  }
  function note(message,buttons){
    window.QuranBar(bar.querySelector('p'),message);
    bar.querySelector('div').replaceChildren(...buttons);
    bar.classList.remove('hidden');
  }
  const hide=()=>bar.classList.add('hidden');

  // Runs the chosen downloads one after another, showing how far they are on any screen.
  async function run(wantMushaf,reciter,audioReciter){
    dialog.close();
    const source=document.getElementById('s3-download-progress');
    const mirror=()=>note(source.textContent,[button('Stop','secondary',()=>window.QuranDownloads.stop()),button('Hide','secondary',()=>{watch.disconnect();hide()})]);
    const watch=new MutationObserver(mirror);
    if(source)watch.observe(source,{childList:true,characterData:true,subtree:true});
    let finished=true;
    if(wantMushaf)finished=await window.QuranDownloads.mushaf(reciter);
    if(audioReciter&&finished)finished=await window.QuranDownloads.audio(audioReciter);
    if(!bar.classList.contains('hidden'))note(source?.textContent||'',[button('Close','secondary',hide)]);
    watch.disconnect();
  }

  async function askMushaf(){
    const reciter=window.QuranDownloads.reciter();
    // The app already carries the pages, so only the recitation is left to offer.
    if(await window.QuranMushaf?.bundled?.())return askAudio(false,reciter);
    show('Download the Mushaf?','Read the Mushaf pages with no internet. This uses about 100 MB, so Wi-Fi is best.',[
      button('Download','primary',()=>askAudio(true,reciter)),
      button('Skip','secondary',()=>askAudio(false,reciter))]);
  }
  function askAudio(wantMushaf,reciter){
    const skip=()=>wantMushaf?run(true,reciter):dialog.close();
    show(wantMushaf?'Download recitation too?':'Download a recitation?','Listen to the whole Quran with no internet.',[
      button('Yes, choose a reciter','primary',()=>pickReciter(wantMushaf,reciter,reciter)),
      button('No, thanks','secondary',skip)]);
  }
  let turn=0;
  function pickReciter(wantMushaf,mushafReciter,chosen){
    const label=document.createElement('label'),select=document.createElement('select'),result=document.createElement('p');
    select.append(...window.QuranData.availableReciters.map(r=>new Option(r.name,r.id)));
    select.value=chosen;if(!select.value)select.selectedIndex=0;
    label.append('Reciter',select);
    result.setAttribute('role','status');
    const download=button('Download','primary',()=>run(wantMushaf,wantMushaf?mushafReciter:null,select.value));
    const skip=button('Skip','secondary',()=>{turn++;wantMushaf?run(true,mushafReciter):dialog.close()});
    show('Choose a reciter','The whole Quran by this reciter.',[download,skip],[label,result]);
    const measure=async()=>{
      const mine=++turn;
      download.disabled=true;result.textContent='Working out the size…';
      const bytes=await window.QuranDownloads.estimate(select.value);
      if(mine!==turn)return;
      download.disabled=false;
      const total=bytes&&bytes+(wantMushaf?1e8:0);
      let text=bytes?'You need about '+size(total)+(wantMushaf?' ('+size(bytes)+' audio and 100 MB Mushaf).':'.'):'The size could not be measured just now. A whole recitation is usually 500 MB to 2 GB.';
      try{const room=await navigator.storage.estimate();if(total&&room.quota-room.usage<total)text+=' This phone may not have enough space for it.'}catch(_){}
      result.textContent=text;
      download.textContent=bytes?'Download '+size(total):'Download';
    };
    select.addEventListener('change',measure);measure();
  }

  // Beside a reciter in Listen.
  const heading=document.querySelector('#listen-surah-panel .listen-list-heading');
  if(heading)heading.after(button('⤓','secondary listen-download rc-icon',()=>{
    if(busy())return note('A download is already running.',[button('Close','secondary',hide)]);
    pickReciter(false,null,window.QuranDownloads.reciter());
  }));

  const offlineButton=document.querySelector('.listen-download');
  offlineButton?.setAttribute('aria-label','Download this reciter for offline');

  // In the Mushaf, ask once.
  const reader=document.getElementById('reader-view');
  if(reader)new MutationObserver(()=>{
    if(reader.dataset.readingLayout!=='mushaf'||reader.classList.contains('hidden')||dialog.open||busy()||!navigator.onLine||get('quranStudioMushafReady')||get('quranStudioMushafAsked'))return;
    set('quranStudioMushafAsked');
    note('Read the Mushaf without internet? About 100 MB.',[
      button('Download','primary',()=>run(true,window.QuranDownloads.reciter())),
      button('Not now','secondary',hide)]);
  }).observe(reader,{attributes:true,attributeFilter:['class','data-reading-layout']});

  // First opening. A shared circle link goes straight to the circle instead.
  if(!get('quranStudioWelcome')&&navigator.onLine&&!location.hash.startsWith('#circle='))setTimeout(()=>{
    if(document.querySelector('dialog[open]')||busy())return;
    set('quranStudioWelcome');set('quranStudioMushafAsked');askMushaf();
  },1200);
})();
