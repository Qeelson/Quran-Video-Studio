// The reciter pages: hear a sample, keep favourites, filter, and download for listening without internet.
(function(){
  const $=s=>document.querySelector(s);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch(error){return fallback}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(error){}};
  const FAVOURITES='quranStudioReciterFavourites',RECENT='quranStudioReciterRecent';
  const favourites=()=>read(FAVOURITES,[]),recent=()=>read(RECENT,[]);
  const all=()=>QuranData.availableReciters,byId=id=>all().find(r=>r.id===String(id));
  // The riwayah is written in square brackets, or else is part of the name ("… (Warsh)").
  const riwayah=item=>/\[([^\]]+)\]/.exec(item.name)?.[1].replace(/ \(.*\)$/,'')||
    [[/warsh/i,'Warsh an Nafi'],[/qaloo?n|qalun/i,'Qalun an Nafi'],[/d[ou]+ri/i,'Ad-Duri'],[/s[ou]+si/i,'As-Susi an Abi Amr'],[/shu.?bah/i,'Shubah an Asim'],[/khalaf/i,'Khalaf an Hamzah']].find(([pattern])=>pattern.test(item.id+' '+item.name))?.[1]||'Hafs an Asim';
  const style=item=>/mujaw?wad/i.test(item.id+' '+item.name)?'Mujawwad':/murattal/i.test(item.id+' '+item.name)?'Murattal':/muallim|teacher/i.test(item.id+' '+item.name)?'Teaching':'';
  const searchable=v=>String(v||'').normalize('NFKD').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g,'').replace(/ٱ/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^a-z0-9\u0621-\u064A]/g,'');
  const defaultId=()=>read('quranStudioPreferences',{}).reciter||'';
  const saved=id=>window.QuranOffline?.saved(id)||0;
  let show='all';

  /* ---------- sample ---------- */
  const audio=new Audio();let sampling='',stopAt=0,ticket=0;
  function marks(){document.querySelectorAll('[data-rc-sample]').forEach(b=>{const on=b.dataset.rcSample===sampling;b.textContent=on?'■':'▶';b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Stop sample':'Play sample')})}
  function stop(){ticket++;sampling='';stopAt=0;audio.pause();marks()}
  audio.onended=stop;
  audio.ontimeupdate=()=>{if(stopAt&&audio.currentTime>=stopAt)stop()};
  async function sample(id){
    if(sampling===id)return stop();
    stop();const mine=ticket;sampling=id;marks();
    if($('#player-play')?.textContent==='❚❚')$('#player-play').click();
    try{
      const item=byId(id);
      const numbers=(await QuranData.surahsForReciter(id)).map(s=>Number(s.number));
      const surah=numbers.includes(1)?1:numbers[0];
      if(item?.source==='mp3quran-surah'){
        if(!surah)throw new Error('No Surahs are available for this reciter.');
        audio.src=item.server+String(surah).padStart(3,'0')+'.mp3';
        stopAt=20;
      }else{
        const pack=await QuranData.recitation(surah,id);
        const track=pack.ayahs.find(t=>Number(t.numberInSurah)===2)||pack.ayahs[0];
        if(mine!==ticket)return;
        const from=(track.segmentStartMs||0)/1000;
        stopAt=Number.isFinite(track.segmentEndMs)?track.segmentEndMs/1000:20;
        audio.src=track.audioUrl+(from?'#t='+from:'');
      }
      if(mine!==ticket)return;
      await audio.play();
    }catch(error){if(mine===ticket){stop();say('Could not play a sample. Check your connection.')}}
  }

  /* ---------- the list ---------- */
  function card(item){
    const star=favourites().includes(item.id),count=saved(item.id);
    const labels=[riwayah(item),style(item),window.QuranSplit?.timed(item.id)?'Word timing':'',count?count+' downloaded':'',item.id===defaultId()?'Default':''].filter(Boolean);
    return '<div class="rc-card"><button type="button" class="rc-sample" data-rc-sample="'+esc(item.id)+'" aria-label="Play sample">▶</button>'+
      '<button type="button" class="rc-open" data-listen-reciter="'+esc(item.id)+'"><b>'+esc(item.name)+'</b>'+(item.arabicName?'<small dir="rtl">'+esc(item.arabicName)+'</small>':'')+
      '<span class="rc-labels">'+labels.map(l=>'<i>'+esc(l)+'</i>').join('')+'</span></button>'+
      '<button type="button" class="rc-star" data-rc-star="'+esc(item.id)+'" aria-pressed="'+star+'" aria-label="Favourite">'+(star?'★':'☆')+'</button></div>';
  }
  function render(){
    const grid=$('#listen-reciter-grid');
    if(!grid)return;
    $('#listen-surah-panel').classList.add('hidden');
    grid.classList.remove('hidden');
    $('#listen-reciter-search').classList.remove('hidden');
    let tools=$('#rc-tools');
    if(!tools){
      tools=Object.assign(document.createElement('div'),{id:'rc-tools',className:'rc-tools'});
      tools.innerHTML=['all:All','favourites:★ Favourites','downloaded:Downloaded'].map(t=>{const [key,label]=t.split(':');return '<button type="button" data-rc-show="'+key+'">'+label+'</button>'}).join('')+'<select id="listen-riwayah" aria-label="Riwayah"></select>';
      grid.before(tools);
      tools.querySelector('select').onchange=render;
    }
    tools.hidden=false;
    tools.querySelectorAll('[data-rc-show]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rcShow===show)));
    const filter=$('#listen-riwayah'),names=[...new Set(all().map(riwayah))].sort(),chosen=names.includes(filter.value)?filter.value:'';
    filter.innerHTML='<option value="">All riwayat ('+names.length+')</option>'+names.map(n=>'<option>'+esc(n)+'</option>').join('');
    filter.value=chosen;
    const q=searchable($('#listen-reciter-search').value),stars=favourites();
    const list=all().filter(item=>(!chosen||riwayah(item)===chosen)&&(!q||searchable(item.name).includes(q)||searchable(item.arabicName).includes(q))&&
      (show==='all'||(show==='favourites'?stars.includes(item.id):saved(item.id)>0)));
    // Favourites stay at the top.
    list.sort((a,b)=>stars.includes(b.id)-stars.includes(a.id));
    const used=show==='all'&&!q&&!chosen?recent().map(byId).filter(Boolean):[];
    const empty=q?'No reciter matches that search.':show==='favourites'?'Tap ☆ beside a reciter to keep them here.':show==='downloaded'?'Nothing downloaded yet. Open a reciter to save Surahs.':'No reciters are available right now.';
    grid.innerHTML=(used.length?'<div class="rc-recent"><span>Recently used</span>'+used.map(item=>'<button type="button" data-listen-reciter="'+esc(item.id)+'">'+esc(item.name.replace(/\s*[\[(].*$/,''))+'</button>').join('')+'</div>':'')+
      (list.map(card).join('')||'<p class="reader-note">'+empty+'</p>');
    marks();
  }

  /* ---------- one reciter ---------- */
  let open='';
  const say=message=>{const node=$('#rc-status');window.QuranBar?.(node,message)};
  function page(id){
    const item=byId(id);if(!item)return;
    open=item.id;stop();
    write(RECENT,[item.id,...recent().filter(other=>other!==item.id)].slice(0,4));
    let box=$('#rc-actions');
    if(!box){
      box=Object.assign(document.createElement('div'),{id:'rc-actions',className:'rc-actions'});
      $('.listen-list-heading').after(box);
      const source=$('#s3-download-progress');
      if(source)new MutationObserver(()=>{say(source.textContent);const busy=!!window.QuranDownloads?.busy();$('#rc-stop').hidden=!busy;if(!busy)refresh()}).observe(source,{childList:true,characterData:true,subtree:true});
    }
    actions();
  }
  function actions(){
    const box=$('#rc-actions'),id=open,star=favourites().includes(id),count=saved(id);
    box.innerHTML='<button type="button" class="rc-sample" data-rc-sample="'+esc(id)+'">▶</button>'+
      '<button type="button" class="secondary" data-rc-star="'+esc(id)+'" aria-pressed="'+star+'">'+(star?'★ Favourite':'☆ Favourite')+'</button>'+
      '<button type="button" class="secondary" data-rc-default aria-pressed="'+(id===defaultId())+'">'+(id===defaultId()?'✓ Default reciter':'Set as default')+'</button>'+
      '<button type="button" class="secondary" data-rc-video>Make video</button>'+
      (count?'<button type="button" class="secondary" data-rc-remove>Delete downloads ('+count+')</button>':'')+
      '<p id="rc-status" role="status"></p><button type="button" class="secondary" id="rc-stop" hidden>Stop download</button>';
    $('#rc-stop').hidden=!window.QuranDownloads?.busy();
    marks();
  }
  // Brings the ticks and buttons up to date after a download or a deletion.
  function refresh(){
    if(!$('#rc-actions'))return;
    const message=$('#rc-status').textContent;actions();say(message);
    document.querySelectorAll('[data-rc-download]').forEach(mark);
  }
  let going=null; // the Surah being downloaded now, with its percentage
  document.addEventListener('quran:download-progress',event=>{going=event.detail;document.querySelectorAll('[data-rc-download]').forEach(mark)});
  function mark(button){
    const surah=Number(button.dataset.rcDownload),done=window.QuranOffline?.has(open,surah);
    const busy=!done&&going&&going.reciter===open&&going.surah===surah;
    button.classList.toggle('rc-busy',!!busy);
    if(busy){button.disabled=false;button.style.setProperty('--p',going.percent);button.textContent=going.percent+'%';button.setAttribute('aria-label','Downloading, '+going.percent+' percent');return}
    button.textContent=done?'✓':'⤓';button.disabled=!!done;button.setAttribute('aria-label',done?'Downloaded':'Download this Surah');
  }
  function setDefault(){
    const profile=read('quranStudioProfile',{}),preferences=read('quranStudioPreferences',{});
    write('quranStudioProfile',{...profile,reciter:open});write('quranStudioPreferences',{...preferences,reciter:open});
    for(const select of [$('#pref-reciter'),$('#reciter')])if(select&&[...select.options].some(o=>o.value===open))select.value=open;
    $('#reciter')?.dispatchEvent(new Event('change'));
    actions();say('This reciter is now your default for listening and video.');
  }
  function video(){
    const select=$('#reciter');
    if(![...select.options].some(o=>o.value===open))return say('This reciter cannot be used in videos yet.');
    stop();select.value=open;select.dispatchEvent(new Event('change'));window.show('quranvideo');
  }

  document.addEventListener('click',event=>{
    const t=event.target.closest('[data-rc-sample],[data-rc-star],[data-rc-show],[data-rc-default],[data-rc-video],[data-rc-remove],[data-rc-download],#rc-stop');
    if(!t)return;
    if(t.dataset.rcSample!==undefined)return sample(t.dataset.rcSample);
    if(t.dataset.rcStar!==undefined){
      const id=t.dataset.rcStar,list=favourites();
      write(FAVOURITES,list.includes(id)?list.filter(other=>other!==id):[...list,id]);
      return t.closest('#rc-actions')?actions():render();
    }
    if(t.dataset.rcShow){show=t.dataset.rcShow;return render()}
    if(t.id==='rc-stop')return window.QuranDownloads.stop();
    if(t.dataset.rcDefault!==undefined)return setDefault();
    if(t.dataset.rcVideo!==undefined)return video();
    if(t.dataset.rcRemove!==undefined)return window.QuranDownloads.remove(open,'all').then(refresh);
    if(t.dataset.rcDownload)return window.QuranDownloads.busy()?say('Wait for the current download to finish.'):window.QuranDownloads.surah(open,Number(t.dataset.rcDownload));
  });
  // Leaving the reciter pages ends the sample.
  document.addEventListener('viewchange',event=>{if(event.detail!=='listen')stop()});
  window.QuranReciters={render,page,mark,stop};
})();
