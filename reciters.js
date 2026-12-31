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
  /* ---------- one card for each reciter ---------- */
  // Different spellings and styles of the same reciter are brought together. Names that may be two people stay apart.
  const SAME=[[/abdulbasit/,'Abdul Basit Abdul Samad'],[/hussary/,'Mahmoud Khalil Al-Hussary'],[/minshaw/,'Mohamed Siddiq Al-Minshawi'],
    [/alafas/,'Mishary Rashid Alafasy'],[/alhudh?aify|alhuthaifi/,'Ali Al-Hudhaify'],[/ibrahimaldosar/,'Ibrahim Al-Dosary']];
  function person(item){
    const name=String(item.baseName||item.name).replace(/\s*(\[|\(|·).*$/,'').trim();
    const plain=name.toLowerCase().replace(/[^a-z]/g,'')||name;
    const known=SAME.find(([pattern])=>pattern.test(plain));
    return known?{key:known[1],name:known[1]}:{key:plain,name};
  }
  function group(items){
    const people=new Map();
    for(const item of items){const who=person(item);if(!people.has(who.key))people.set(who.key,{...who,items:[]});people.get(who.key).items.push(item)}
    return [...people.values()];
  }
  // Names are shown without the recitation in brackets; the small labels underneath stay.
  function card(who){
    const only=who.items.length===1?who.items[0]:null;
    const arabic=who.items.find(item=>item.arabicName)?.arabicName.replace(/\s*\(.*?\)/g,'');
    const name='<b>'+esc(who.name)+'</b>'+(arabic?'<small dir="rtl">'+esc(arabic)+'</small>':'');
    const count=who.items.filter(item=>saved(item.id)>0).length;
    const labels=(only?[riwayah(only),style(only),kindLabel(only),timingLabel([only]),saved(only.id)?saved(only.id)+' downloaded':'',only.id===defaultId()?'Default':'']
      :[who.items.length+' recitations',timingLabel(who.items),count?count+' downloaded':'',who.items.some(item=>item.id===defaultId())?'Default':'']).filter(Boolean);
    const text=name+'<span class="rc-labels">'+labels.map(l=>'<i>'+esc(l)+'</i>').join('')+'</span>';
    // A reciter with several recitations plays the one last used; the card opens them all.
    const main=only||recent().map(byId).find(item=>who.items.includes(item))||who.items[0];
    const star=who.items.some(item=>favourites().includes(item.id));
    return '<div class="rc-card"><button type="button" class="rc-sample" data-rc-sample="'+esc(main.id)+'" aria-label="Play sample">▶</button>'+
      '<button type="button" class="rc-open" '+(only?'data-listen-reciter="'+esc(only.id)+'"':'data-rc-person="'+esc(who.key)+'" aria-haspopup="dialog"')+'>'+text+'</button>'+
      '<button type="button" class="rc-star" data-rc-star="'+esc(main.id)+'"'+(only?'':' data-rc-all="'+esc(who.items.map(item=>item.id).join('|'))+'"')+' aria-pressed="'+star+'" aria-label="Favourite">'+(star?'★':'☆')+'</button></div>';
  }

  /* ---------- choosing a recitation ---------- */
  let choosing=null; // {key, ids}
  const recitation=item=>[/\[([^\]]+)\]/.exec(item.name)?.[1]||riwayah(item),style(item)].filter(Boolean).join(', ');
  const timingLabel=items=>items.some(item=>window.QuranSplit?.timed(item.id))?'Word timing':'No word timing';
  const kindLabel=item=>item.source==='mp3quran-surah'?'Whole Surah':'Verse by verse';
  const describe=item=>({name:person(item).name,recitation:recitation(item)+(item.total<114?' · '+item.total+' Surahs':'')+' · '+kindLabel(item)+' · '+timingLabel([item])});
  function choice(item){
    const star=favourites().includes(item.id),count=saved(item.id);
    const title=recitation(item);
    const labels=[item.source==='mp3quran-surah'?'Whole Surah':'Verse by verse',item.total<114?item.total+' Surahs':'',
      timingLabel([item]),count?count+' downloaded':'',item.id===defaultId()?'Default':''].filter(Boolean);
    return '<div class="rc-choice"><button type="button" class="rc-sample" data-rc-sample="'+esc(item.id)+'" aria-label="Play sample">▶</button>'+
      '<button type="button" class="rc-open" data-listen-reciter="'+esc(item.id)+'"><b>'+esc(title)+'</b><span class="rc-labels">'+labels.map(l=>'<i>'+esc(l)+'</i>').join('')+'</span></button>'+
      '<button type="button" class="rc-star" data-rc-star="'+esc(item.id)+'" aria-pressed="'+star+'" aria-label="Favourite">'+(star?'★':'☆')+'</button></div>';
  }
  function choices(){
    const items=choosing.ids.map(byId).filter(Boolean);
    $('#rc-choose-list').innerHTML=items.map(choice).join('');
    marks();
  }
  function choose(key){
    const who=shown.find(entry=>entry.key===key);if(!who)return;
    let box=$('#rc-choose');
    if(!box){
      box=Object.assign(document.createElement('dialog'),{id:'rc-choose',className:'sleep-timer-dialog rc-choose'});
      box.setAttribute('aria-labelledby','rc-choose-name');
      box.innerHTML='<div class="sleep-timer-panel"><div class="sleep-timer-heading"><div><span class="eyebrow">CHOOSE A RECITATION</span><h3 id="rc-choose-name"></h3></div>'+
        '<button type="button" class="rc-close" aria-label="Close">✕</button></div><div id="rc-choose-list"></div></div>';
      document.body.append(box);
      box.addEventListener('click',event=>{
        if(event.target===box||event.target.closest('.rc-close'))return box.close();
        // The reader opens the Surah list from the same tap.
        if(event.target.closest('[data-listen-reciter]'))box.close();
      });
      box.addEventListener('close',()=>{if(sampling)stop()});
    }
    choosing={key,ids:who.items.map(item=>item.id)};
    $('#rc-choose-name').textContent=who.name;
    choices();
    box.showModal();
  }

  let shown=[];
  function render(){
    const grid=$('#listen-reciter-grid');
    if(!grid)return;
    $('#listen-surah-panel').classList.add('hidden');
    grid.classList.remove('hidden');
    $('#listen-reciter-search').classList.remove('hidden');
    let tools=$('#rc-tools');
    if(!tools){
      tools=Object.assign(document.createElement('div'),{id:'rc-tools',className:'rc-tools'});
      tools.innerHTML='<label class="rc-riwayah"><span aria-hidden="true"></span><select id="listen-riwayah" aria-label="Riwayah"></select></label>';
      grid.before(tools);
      tools.prepend($('#listen-reciter-search'));
      tools.querySelector('select').onchange=render;
    }
    tools.hidden=false;
    const filter=$('#listen-riwayah'),names=[...new Set(all().map(riwayah))].sort(),chosen=names.includes(filter.value)?filter.value:'';
    filter.innerHTML='<option value="">All riwayat ('+names.length+')</option>'+names.map(n=>'<option>'+esc(n)+'</option>').join('');
    filter.value=chosen;
    // The narrow button shows a short name; the list shows the full ones.
    tools.querySelector('.rc-riwayah span').textContent=chosen?chosen.split(' an ')[0]:'All riwayat';
    const q=searchable($('#listen-reciter-search').value),stars=favourites();
    const list=all().filter(item=>!chosen||riwayah(item)===chosen);
    // A search matches a reciter by any spelling. Favourites stay at the top.
    const starred=who=>who.items.some(item=>stars.includes(item.id));
    shown=group(list).filter(who=>!q||searchable(who.name).includes(q)||who.items.some(item=>searchable(item.name).includes(q)||searchable(item.arabicName).includes(q)));
    shown.sort((a,b)=>starred(b)-starred(a));
    const used=!q&&!chosen?recent().map(byId).filter(Boolean).slice(0,1):[];
    const empty=q?'No reciter matches that search.':'No reciters are available right now.';
    grid.innerHTML=(used.length?'<div class="rc-recent"><span>Last reciter</span>'+used.map(item=>'<button type="button" data-listen-reciter="'+esc(item.id)+'">'+esc(person(item).name)+'</button>').join('')+'</div>':'')+
      (shown.map(card).join('')||'<p class="reader-note">'+empty+'</p>');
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
    const t=event.target.closest('[data-rc-sample],[data-rc-star],[data-rc-default],[data-rc-video],[data-rc-remove],[data-rc-download],[data-rc-person],#rc-stop');
    if(!t)return;
    if(t.dataset.rcPerson!==undefined)return choose(t.dataset.rcPerson);
    if(t.dataset.rcSample!==undefined)return sample(t.dataset.rcSample);
    if(t.dataset.rcStar!==undefined){
      const id=t.dataset.rcStar,list=favourites();
      // On a card for several recitations, the star clears all of them or adds the one that plays.
      const ids=t.dataset.rcAll?.split('|')||[id];
      write(FAVOURITES,ids.some(one=>list.includes(one))?list.filter(other=>!ids.includes(other)):[...list,id]);
      if(t.closest('#rc-actions'))return actions();
      render();
      if(t.closest('#rc-choose'))choices();
      return;
    }
    if(t.id==='rc-stop')return window.QuranDownloads.stop();
    if(t.dataset.rcDefault!==undefined)return setDefault();
    if(t.dataset.rcVideo!==undefined)return video();
    if(t.dataset.rcRemove!==undefined)return window.QuranDownloads.remove(open,'all').then(refresh);
    if(t.dataset.rcDownload)return window.QuranDownloads.busy()?say('Wait for the current download to finish.'):window.QuranDownloads.surah(open,Number(t.dataset.rcDownload));
  });
  // Leaving the reciter pages ends the sample.
  document.addEventListener('viewchange',event=>{if(event.detail!=='listen'){$('#rc-choose')?.close();stop()}});
  window.QuranReciters={render,page,describe,riwayah,mark,stop};
})();
