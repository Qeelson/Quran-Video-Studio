(function(){
const $=s=>document.querySelector(s);
const STORE={prefs:"quranStudioAzkarPreferences",progress:"quranStudioAzkarProgress",favs:"quranStudioAzkarFavourites",last:"quranStudioAzkarLast"};
const defaults={arabicSize:30,transliteration:true,translation:true,references:true,keepProgress:true};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch(e){return fallback}};
let prefs={...defaults,...read(STORE.prefs,{})},progress=read(STORE.progress,{}),favs=read(STORE.favs,[]),activeCategory=null,activeChapter=null,showFavourites=false;
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(e){setStatus("Could not save Azkar data on this device.")}};
const setStatus=message=>{const el=$("#azkar-status");if(el)el.textContent=message};
const esc=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function updateProgress(){const el=$("#azkar-progress-count");if(el)el.textContent=Object.values(progress).reduce((n,p)=>n+(p.date===today()?(p.count||0):0),0)}
function applyPrefs(){document.documentElement.style.setProperty("--azkar-arabic-size",prefs.arabicSize+"px");const size=$("#azkar-arabic-size"),out=$("#azkar-arabic-size-out");if(size)size.value=prefs.arabicSize;if(out)out.textContent=prefs.arabicSize+" px";const ids={transliteration:"azkar-show-transliteration",translation:"azkar-show-translation",references:"azkar-show-references",keepProgress:"azkar-keep-progress"};Object.keys(ids).forEach(k=>{const el=$("#"+ids[k]);if(el)el.checked=!!prefs[k]})}
const ICONS={morning:'sun',evening:'moon',daily:'tasbih',salah:'dua',sleep:'bed',waking:'sunrise',protection:'shield',travel:'bag',food:'food',mosque:'mosque',home:'home',quran:'quran',forgiveness:'dua',guidance:'explore',patience:'leaf',provision:'sprout',family:'home',wellbeing:'sun',prayer:'mosque',sickness:'heart','hisnul-muslim':'quran'};
function iconFor(c){return ICONS[c.id]?'<svg class="ui-icon"><use href="#i-'+ICONS[c.id]+'"/></svg>':c.icon}
function renderCategories(){const host=$("#azkar-categories");if(!host)return;host.classList.toggle("hidden",!!activeCategory||showFavourites);const card=c=>'<button class="azkar-category" data-category="'+c.id+'"><span class="azkar-category-icon">'+iconFor(c)+'</span><span><b>'+esc(c.name)+'</b><small dir="rtl">'+esc(c.arabic)+'</small></span></button>';
 const byId=new Map(window.AzkarData.categories.map(c=>[c.id,c]));
 host.innerHTML=(window.AzkarLibrary?.groups||[]).map(([name,ids])=>'<h3 class="azkar-group">'+name+'</h3>'+ids.filter(id=>byId.has(id)).map(id=>card(byId.get(id))).join("")).join("")}
function renderEntries(){
 const panel=$("#azkar-list-panel"),host=$("#azkar-entries");if(!panel||!host)return;panel.classList.remove("hidden");
 const cat=window.AzkarData.categories.find(c=>c.id===activeCategory);$("#azkar-category-title").textContent=showFavourites?"Favourites":(cat?.name||"Search results");$("#azkar-category-subtitle").textContent=showFavourites?"Your saved remembrances":(cat?.description||"Matching remembrances");
 const q=($("#azkar-search")?.value||"").trim().toLocaleLowerCase();
 let items=window.AzkarData.entries.filter(e=>(showFavourites?favs.includes(e.id):(!activeCategory||e.categories.includes(activeCategory)))&&(!q||[e.title,e.arabic,e.transliteration,e.translation,e.reference].join(" ").toLocaleLowerCase().includes(q)));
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
 host.innerHTML=items.map((e,i)=>{
 const p=progress[e.id],n=p?.date===today()?p.count||0:0,done=n>=e.count;
 return (activeCategory==="hisnul-muslim"&&!activeChapter&&e.chapter&&items[i-1]?.chapter!==e.chapter?'<h3 class="azkar-chapter-heading">'+esc(e.chapter)+'</h3>':'')+'<article class="azkar-entry"><div class="azkar-entry-top"><h4>'+esc(e.title)+'</h4><div class="azkar-actions"><button type="button" data-speak="'+e.id+'" aria-label="Play recording"><svg class="ui-icon" aria-hidden="true"><use href="#i-speaker"/></svg></button><button type="button" data-record="'+e.id+'" aria-label="Add or replace recording"><svg class="ui-icon" aria-hidden="true"><use href="#i-mic"/></svg></button><button type="button" data-fav="'+e.id+'" aria-label="Toggle favourite">'+(favs.includes(e.id)?"♥":"♡")+'</button><button type="button" data-share="'+e.id+'" aria-label="Share">↗</button></div></div><div class="azkar-arabic" dir="rtl" lang="ar">'+esc(e.arabic)+'</div>'+(prefs.transliteration&&e.transliteration?'<p class="azkar-transliteration"><b>Transliteration</b><br>'+esc(e.transliteration)+'</p>':'')+(prefs.translation?'<div class="azkar-translation"><b>Translation</b><br>'+esc(e.translation)+'</div>':'')+(prefs.references?'<div class="azkar-reference">Source: '+esc(e.reference)+' <a href="'+esc(e.url)+'" target="_blank" rel="noopener">Read source ↗</a></div>':'')+'<div class="azkar-counter"><strong>Repeated: '+n+' / '+e.count+'</strong><button type="button" data-count="'+e.id+'" '+(done?'disabled':'')+'>'+(done?'✓ Completed':'+ Add count')+'</button></div></article>'
 }).join("");
}
async function shareEntry(id){const e=window.AzkarData.entries.find(x=>x.id===id);if(!e)return;const text=[e.title,e.arabic,e.transliteration,e.translation,e.reference,e.url].filter(Boolean).join("\n\n");try{const native=window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.Share;if(native)await native.share({title:e.title,text});else if(navigator.share)await navigator.share({title:e.title,text});else{await navigator.clipboard.writeText(text);setStatus("Copied so you can share it.")}}catch(error){if(error.name!=="AbortError"&&!/cancel/i.test(error.message||""))setStatus("Could not share on this device.")}}
function openCategory(id){activeCategory=id;activeChapter=null;showFavourites=false;save(STORE.last,id);renderCategories();renderEntries();$("#azkar-list-panel").scrollIntoView({behavior:"smooth",block:"start"})}
function updatePrefs(){prefs={arabicSize:Number($("#azkar-arabic-size").value),transliteration:$("#azkar-show-transliteration").checked,translation:$("#azkar-show-translation").checked,references:$("#azkar-show-references").checked,keepProgress:$("#azkar-keep-progress").checked};save(STORE.prefs,prefs);applyPrefs();if(activeCategory||showFavourites)renderEntries();const s=$("#azkar-settings-status");if(s)s.textContent="Azkar preferences saved on this device."}
document.addEventListener("click",event=>{
 const cat=event.target.closest("[data-category]");if(cat){openCategory(cat.dataset.category);return}
 const chapter=event.target.closest("[data-chapter]");if(chapter){activeChapter=Number(chapter.dataset.chapter);renderEntries();$("#azkar-list-panel").scrollIntoView({block:"start"});return}
 const count=event.target.closest("[data-count]");if(count){const id=count.dataset.count,e=window.AzkarData.entries.find(x=>x.id===id);if(!e)return;const old=progress[id]?.date===today()?progress[id].count:0;progress[id]={date:today(),count:Math.min(e.count,old+1)};if(prefs.keepProgress)save(STORE.progress,progress);updateProgress();renderEntries();return}
 const fav=event.target.closest("[data-fav]");if(fav){const id=fav.dataset.fav;favs=favs.includes(id)?favs.filter(x=>x!==id):[...favs,id];save(STORE.favs,favs);renderEntries();return}
 const share=event.target.closest("[data-share]");if(share){shareEntry(share.dataset.share);return}
 const speak=event.target.closest("[data-speak]");if(speak){RecordedAudio.play("azkar",speak.dataset.speak,setStatus);return}
 const replace=event.target.closest("[data-record]");if(replace){RecordedAudio.choose("azkar",replace.dataset.record,setStatus);return}
});
$("#azkar-back")?.addEventListener("click",()=>{if(activeChapter){activeChapter=null;renderEntries();return}activeCategory=null;showFavourites=false;$("#azkar-list-panel").classList.add("hidden");renderCategories()});
$("#azkar-favourites")?.addEventListener("click",()=>{activeCategory=null;activeChapter=null;showFavourites=true;$("#azkar-categories").classList.add("hidden");renderEntries()});
$("#azkar-search")?.addEventListener("input",()=>{const q=$("#azkar-search").value.trim();if(q){activeCategory=null;showFavourites=false;$("#azkar-categories").classList.add("hidden");renderEntries()}else if(!activeCategory&&!showFavourites){$("#azkar-list-panel").classList.add("hidden");renderCategories()}else renderEntries()});
["azkar-arabic-size","azkar-show-transliteration","azkar-show-translation","azkar-show-references","azkar-keep-progress"].forEach(id=>$("#"+id)?.addEventListener("input",updatePrefs));
document.addEventListener("viewchange",event=>{if(event.detail!=="azkar")RecordedAudio.stop();if(event.detail==="azkar"){updateProgress();if(!activeCategory&&!showFavourites){const last=read(STORE.last,null);renderCategories();if(last&&window.AzkarData.categories.some(c=>c.id===last))openCategory(last)}}});
applyPrefs();renderCategories();updateProgress();
})();