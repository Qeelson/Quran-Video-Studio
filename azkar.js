(function(){
const $=s=>document.querySelector(s);
const STORE={prefs:"quranStudioAzkarPreferences",progress:"quranStudioAzkarProgress",favs:"quranStudioAzkarFavourites",last:"quranStudioAzkarLast",place:"quranStudioAzkarPlace"};
const defaults={arabicSize:30,transliteration:true,translation:true,references:true,keepProgress:true,vibrate:true,autoNext:true};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch(e){return fallback}};
let prefs={...defaults,...read(STORE.prefs,{})},progress=read(STORE.progress,{}),favs=read(STORE.favs,[]),activeCategory=null,activeChapter=null,showFavourites=false;
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(e){setStatus("Could not save Azkar data on this device.")}};
const setStatus=message=>{const el=$("#azkar-status");if(el)el.textContent=message};
const esc=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function updateProgress(){const el=$("#azkar-progress-count");if(el)el.textContent=Object.values(progress).reduce((n,p)=>n+(p.date===today()?(p.count||0):0),0)}
function applyPrefs(){requestAnimationFrame(()=>requestAnimationFrame(fitFocus));document.documentElement.style.setProperty("--azkar-arabic-size",prefs.arabicSize+"px");const size=$("#azkar-arabic-size"),out=$("#azkar-arabic-size-out");if(size)size.value=prefs.arabicSize;if(out)out.textContent=prefs.arabicSize+" px";const ids={transliteration:"azkar-show-transliteration",translation:"azkar-show-translation",references:"azkar-show-references",keepProgress:"azkar-keep-progress",vibrate:"azkar-vibrate",autoNext:"azkar-auto-next"};Object.keys(ids).forEach(k=>{const el=$("#"+ids[k]);if(el)el.checked=!!prefs[k]})}
const ICONS={morning:'sun',evening:'moon',daily:'tasbih',salah:'dua',sleep:'bed',waking:'sunrise',protection:'shield',travel:'bag',food:'food',mosque:'mosque',home:'home',quran:'quran',forgiveness:'dua',guidance:'explore',patience:'leaf',provision:'sprout',family:'home',wellbeing:'sun',prayer:'mosque',sickness:'heart','hisnul-muslim':'quran'};
function iconFor(c){return ICONS[c.id]?'<svg class="ui-icon"><use href="#i-'+ICONS[c.id]+'"/></svg>':c.icon}
function renderCategories(){const host=$("#azkar-categories");if(!host)return;host.classList.toggle("hidden",!!activeCategory||showFavourites);const card=c=>'<button class="azkar-category" data-category="'+c.id+'"><span class="azkar-category-icon">'+iconFor(c)+'</span><span><b>'+esc(c.name)+'</b><small dir="rtl">'+esc(c.arabic)+'</small></span></button>';
 const byId=new Map(window.AzkarData.categories.map(c=>[c.id,c]));
 host.innerHTML=(window.AzkarLibrary?.groups||[]).map(([name,ids])=>'<h3 class="azkar-group">'+name+'</h3>'+ids.filter(id=>byId.has(id)).map(id=>card(byId.get(id))).join("")).join("")}
/* One at a time: count the zikr on screen, then the next one comes by itself. */
let focusKey=null,focusPos=0,focusItems=[],advance=null,wake=null;
const done=e=>countOf(e)>=(e.count||1);
const countOf=e=>progress[e.id]?.date===today()?progress[e.id].count||0:0;
function setCount(e,n){progress[e.id]={date:today(),count:Math.max(0,Math.min(e.count||1,n))};if(prefs.keepProgress)save(STORE.progress,progress);updateProgress()}
async function keepAwake(on){try{if(on&&!wake){wake=await navigator.wakeLock?.request("screen");wake?.addEventListener("release",()=>{wake=null})}else if(!on&&wake){const lock=wake;wake=null;await lock.release()}}catch(e){}}
function focusMode(on){$("#azkar-view")?.classList.toggle("azkar-focus",on);document.body.classList.toggle("azkar-counting",on);if(!on){clearTimeout(advance);keepAwake(false)}}
/* The words take the room they need and the counter takes the rest, so there is no empty gap. */
function fitFocus(){
 const card=$(".focus-card:not(.focus-end)"),text=card?.querySelector(".focus-text");if(!text||!card.offsetParent)return;
 const bar=$("#toolbar"),box=bar?.getBoundingClientRect(),below=box&&box.height&&box.top>innerHeight/2?innerHeight-box.top+6:12;
 card.style.height=Math.max(380,innerHeight-(card.getBoundingClientRect().top+scrollY)-below)+"px";
 card.style.setProperty("--count","0px");
 const words=[...text.children].reduce((sum,el)=>{const s=getComputedStyle(el);return sum+el.offsetHeight+parseFloat(s.marginTop||0)*(el===text.firstElementChild?0:1)+parseFloat(s.marginBottom||0)*(el===text.lastElementChild?0:1)},34);
 const others=[...card.children].filter(el=>el!==text).reduce((sum,el)=>sum+el.offsetHeight,0)+12*(card.children.length-1);
 const free=card.clientHeight-others-words;
 card.style.setProperty("--count",Math.round(Math.max(120,Math.min(free,card.clientWidth-20,340)))+"px");
 // Fade the bottom of the words while there is more to scroll to.
 const more=()=>text.classList.toggle("more",text.scrollHeight-text.clientHeight-text.scrollTop>20);
 text.onscroll=more;more();
}
window.addEventListener("resize",()=>requestAnimationFrame(fitFocus));
document.fonts?.ready.then(fitFocus);
/* Each category remembers today's place, so opening it again carries on from there. */
const placeOf=key=>{const p=read(STORE.place,{})[key];return p?.date===today()?p.pos:null};
function keepPlace(){if(focusKey)save(STORE.place,{...read(STORE.place,{}),[focusKey]:{date:today(),pos:focusPos}})}
function goTo(pos){clearTimeout(advance);focusPos=Math.max(0,Math.min(focusItems.length,pos));keepPlace();renderFocus();window.scrollTo(0,0)}
function renderFocus(){
 const host=$("#azkar-entries"),total=focusItems.length;if(!host)return;
 const finished=focusItems.filter(done).length,bar='<div class="focus-bar"><span style="width:'+Math.round(finished/total*100)+'%"></span></div>';
 if(focusPos>=total){
  const left=total-finished;keepAwake(false);
  host.innerHTML='<div class="focus-card focus-end">'+bar+'<h3>'+(left?'Almost done':'Completed ✓')+'</h3><p>'+(left?left+' still to say.':'May Allah accept it from you.')+'</p><div class="focus-buttons">'+(left?'<button type="button" class="primary" data-focus="left">Go to the ones left</button>':'')+'<button type="button" class="secondary" data-focus="again">Start again</button><button type="button" class="secondary" data-focus="back">Back</button></div></div>';return
 }
 const e=focusItems[focusPos],n=countOf(e),goal=e.count||1,complete=done(e);keepAwake(true);
 host.innerHTML='<div class="focus-card"><div class="focus-top"><b>'+(focusPos+1)+' of '+total+'</b><div class="azkar-actions"><button type="button" data-speak="'+e.id+'" aria-label="Play recording"><svg class="ui-icon" aria-hidden="true"><use href="#i-speaker"/></svg></button><button type="button" data-fav="'+e.id+'" aria-label="Toggle favourite">'+(favs.includes(e.id)?"♥":"♡")+'</button><button type="button" data-share="'+e.id+'" aria-label="Share">↗</button></div></div>'+bar+
 '<div class="focus-text"><h4>'+esc(e.title)+'</h4><div class="azkar-arabic" dir="rtl" lang="ar">'+esc(e.arabic)+'</div>'+(prefs.transliteration&&e.transliteration?'<p class="azkar-transliteration">'+esc(e.transliteration)+'</p>':'')+(prefs.translation&&e.translation?'<p class="azkar-translation">'+esc(e.translation)+'</p>':'')+(prefs.references?'<p class="azkar-reference">Source: '+esc(e.reference)+' <a href="'+esc(e.url)+'" target="_blank" rel="noopener">Read ↗</a></p>':'')+'</div>'+
 '<div class="focus-dock"><button type="button" class="focus-count'+(complete?' complete':'')+'" data-focus="count" style="--p:'+Math.round(n/goal*100)+'" aria-label="Count"><span aria-live="polite">'+(complete?'<b>✓</b><small>'+(goal>1?goal+' / '+goal:'Done')+'</small>':goal>1?'<b>'+n+'</b><small>of '+goal+'</small>':'<b class="word">Done</b><small>tap</small>')+'</span></button>'+
 '<div class="focus-buttons"><button type="button" class="secondary" data-focus="previous"'+(focusPos?'':' disabled')+'>‹ Previous</button><button type="button" class="secondary" data-focus="undo"'+(n?'':' disabled')+'>Undo</button><button type="button" class="secondary" data-focus="reset"'+(n?'':' disabled')+'>Reset</button><button type="button" class="secondary" data-focus="next">'+(complete?'Next ›':'Skip ›')+'</button></div></div></div>';
 fitFocus();requestAnimationFrame(fitFocus);
}
function focusAction(action){
 const e=focusItems[focusPos];
 if(action==="count"&&e){
  if(done(e)){goTo(focusPos+1);return}
  setCount(e,countOf(e)+1);
  if(done(e)){if(prefs.vibrate)navigator.vibrate?.(120);renderFocus();if(prefs.autoNext)advance=setTimeout(()=>goTo(focusPos+1),700)}else{if(prefs.vibrate)navigator.vibrate?.(15);renderFocus()}
 }
 else if(action==="undo"&&e){clearTimeout(advance);setCount(e,countOf(e)-1);renderFocus()}
 else if(action==="reset"&&e){clearTimeout(advance);setCount(e,0);renderFocus()}
 else if(action==="previous")goTo(focusPos-1);
 else if(action==="next")goTo(focusPos+1);
 else if(action==="left")goTo(focusItems.findIndex(x=>!done(x)));
 else if(action==="again"){focusItems.forEach(x=>setCount(x,0));goTo(0)}
 else if(action==="back")$("#azkar-back")?.click();
}
function renderEntries(){
 const panel=$("#azkar-list-panel"),host=$("#azkar-entries");if(!panel||!host)return;panel.classList.remove("hidden");
 const cat=window.AzkarData.categories.find(c=>c.id===activeCategory);$("#azkar-category-title").textContent=showFavourites?"Favourites":(cat?.name||"Search results");$("#azkar-category-subtitle").textContent=showFavourites?"Your saved remembrances":(cat?.description||"Matching remembrances");
 const q=($("#azkar-search")?.value||"").trim().toLocaleLowerCase();
 let items=window.AzkarData.entries.filter(e=>(showFavourites?favs.includes(e.id):(!activeCategory||e.categories.includes(activeCategory)))&&(!q||[e.title,e.arabic,e.transliteration,e.translation,e.reference].join(" ").toLocaleLowerCase().includes(q)));
 focusMode(false);
 const back=$("#azkar-back");if(back)back.textContent=activeChapter?"← Chapters":"← Categories";
 if(activeCategory==="hisnul-muslim"&&!showFavourites&&!q){
  const title=text=>{const t=text.trim();return t.charAt(0).toUpperCase()+t.slice(1)};
  const chapters=[...new Map(items.map(e=>[e.chapterOrder,e.chapter])).entries()];
  if(!activeChapter){
   host.innerHTML='<div class="azkar-chapter-list">'+chapters.map(([order,name],i)=>'<button type="button" class="azkar-chapter" data-chapter="'+order+'"><b>'+(i+1)+'</b><span>'+esc(title(name))+'</span><small>'+items.filter(e=>e.chapterOrder===order).length+'</small></button>').join("")+'</div>';return
  }
  $("#azkar-category-subtitle").textContent=title(chapters.find(c=>c[0]===activeChapter)?.[1]||"");
  items=items.filter(e=>e.chapterOrder===activeChapter);
 }
 if(!items.length){host.innerHTML='<div class="azkar-empty">'+(showFavourites?"You have not saved any favourites yet. Tap the heart to save one.":q?"Nothing matched your search. Try another word.":"Verified entries for this category are being added. Only entries with a traceable source will be published.")+'</div>';return}
 const single=activeCategory&&!showFavourites&&!q;
 if(single){
  const key=activeCategory+":"+(activeChapter||"");
  focusItems=items;
  if(key!==focusKey){focusKey=key;const first=items.findIndex(x=>!done(x));focusPos=placeOf(key)??(first<0?items.length:first)}
  focusPos=Math.min(focusPos,items.length);focusMode(true);renderFocus();return
 }
 host.innerHTML=items.map((e,i)=>{
 const p=progress[e.id],n=p?.date===today()?p.count||0:0,done=n>=e.count;
 return (activeCategory==="hisnul-muslim"&&!activeChapter&&e.chapter&&items[i-1]?.chapter!==e.chapter?'<h3 class="azkar-chapter-heading">'+esc(e.chapter)+'</h3>':'')+'<article class="azkar-entry"><div class="azkar-entry-top"><h4>'+esc(e.title)+'</h4><div class="azkar-actions"><button type="button" data-speak="'+e.id+'" aria-label="Play recording"><svg class="ui-icon" aria-hidden="true"><use href="#i-speaker"/></svg></button><button type="button" data-record="'+e.id+'" aria-label="Add or replace recording"><svg class="ui-icon" aria-hidden="true"><use href="#i-mic"/></svg></button><button type="button" data-fav="'+e.id+'" aria-label="Toggle favourite">'+(favs.includes(e.id)?"♥":"♡")+'</button><button type="button" data-share="'+e.id+'" aria-label="Share">↗</button></div></div><div class="azkar-arabic" dir="rtl" lang="ar">'+esc(e.arabic)+'</div>'+(prefs.transliteration&&e.transliteration?'<p class="azkar-transliteration"><b>Transliteration</b><br>'+esc(e.transliteration)+'</p>':'')+(prefs.translation?'<div class="azkar-translation"><b>Translation</b><br>'+esc(e.translation)+'</div>':'')+(prefs.references?'<div class="azkar-reference">Source: '+esc(e.reference)+' <a href="'+esc(e.url)+'" target="_blank" rel="noopener">Read source ↗</a></div>':'')+'<div class="azkar-counter"><strong>Repeated: '+n+' / '+e.count+'</strong><button type="button" data-count="'+e.id+'" '+(done?'disabled':'')+'>'+(done?'✓ Completed':'+ Add count')+'</button></div></article>'
 }).join("");
}
function shareEntry(id){const e=window.AzkarData.entries.find(x=>x.id===id);if(!e)return;const text=[e.title,e.arabic,e.transliteration,e.translation,e.reference,e.url].filter(Boolean).join("\n\n");QuranShareChoice({arabic:e.arabic,english:e.translation||"",reference:e.reference||e.title,text})}
function openCategory(id){focusKey=null;activeCategory=id;activeChapter=null;showFavourites=false;save(STORE.last,id);renderCategories();renderEntries();if(document.body.classList.contains("azkar-counting"))window.scrollTo(0,0);else $("#azkar-list-panel").scrollIntoView({behavior:"smooth",block:"start"})}
function updatePrefs(){prefs={arabicSize:Number($("#azkar-arabic-size").value),transliteration:$("#azkar-show-transliteration").checked,translation:$("#azkar-show-translation").checked,references:$("#azkar-show-references").checked,keepProgress:$("#azkar-keep-progress").checked,vibrate:$("#azkar-vibrate").checked,autoNext:$("#azkar-auto-next").checked};save(STORE.prefs,prefs);applyPrefs();if(activeCategory||showFavourites)renderEntries();const s=$("#azkar-settings-status");if(s)s.textContent="Azkar preferences saved on this device."}
document.addEventListener("click",event=>{
 const cat=event.target.closest("[data-category]");if(cat){openCategory(cat.dataset.category);return}
 const chapter=event.target.closest("[data-chapter]");if(chapter){focusKey=null;activeChapter=Number(chapter.dataset.chapter);renderEntries();if(document.body.classList.contains("azkar-counting"))window.scrollTo(0,0);else $("#azkar-list-panel").scrollIntoView({block:"start"});return}
 const act=event.target.closest("[data-focus]");if(act){focusAction(act.dataset.focus);return}
 const count=event.target.closest("[data-count]");if(count){const id=count.dataset.count,e=window.AzkarData.entries.find(x=>x.id===id);if(!e)return;const old=progress[id]?.date===today()?progress[id].count:0;progress[id]={date:today(),count:Math.min(e.count,old+1)};if(prefs.keepProgress)save(STORE.progress,progress);updateProgress();renderEntries();return}
 const fav=event.target.closest("[data-fav]");if(fav){const id=fav.dataset.fav;favs=favs.includes(id)?favs.filter(x=>x!==id):[...favs,id];save(STORE.favs,favs);renderEntries();return}
 const share=event.target.closest("[data-share]");if(share){shareEntry(share.dataset.share);return}
 const speak=event.target.closest("[data-speak]");if(speak){RecordedAudio.play("azkar",speak.dataset.speak,setStatus);return}
 const replace=event.target.closest("[data-record]");if(replace){RecordedAudio.choose("azkar",replace.dataset.record,setStatus);return}
});
$("#azkar-back")?.addEventListener("click",()=>{focusKey=null;if(activeChapter){activeChapter=null;renderEntries();return}focusMode(false);activeCategory=null;showFavourites=false;$("#azkar-list-panel").classList.add("hidden");renderCategories()});
$("#azkar-favourites")?.addEventListener("click",()=>{activeCategory=null;activeChapter=null;showFavourites=true;focusMode(false);$("#azkar-categories").classList.add("hidden");renderEntries()});
$("#azkar-search")?.addEventListener("input",()=>{const q=$("#azkar-search").value.trim();if(q){activeCategory=null;showFavourites=false;$("#azkar-categories").classList.add("hidden");renderEntries()}else if(!activeCategory&&!showFavourites){$("#azkar-list-panel").classList.add("hidden");renderCategories()}else renderEntries()});
["azkar-arabic-size","azkar-show-transliteration","azkar-show-translation","azkar-show-references","azkar-keep-progress","azkar-vibrate","azkar-auto-next"].forEach(id=>$("#"+id)?.addEventListener("input",updatePrefs));
document.addEventListener("viewchange",event=>{if(event.detail!=="azkar"){document.body.classList.remove("azkar-counting");RecordedAudio.stop();clearTimeout(advance);keepAwake(false)}if(event.detail==="azkar"){updateProgress();/* Always begin at the categories; today's counts are kept. */focusKey=null;activeCategory=null;activeChapter=null;showFavourites=false;focusMode(false);const search=$("#azkar-search");if(search)search.value="";$("#azkar-list-panel")?.classList.add("hidden");renderCategories();window.scrollTo(0,0)}});
applyPrefs();renderCategories();updateProgress();
})();