// One Azkar & Dua library: duas join the Azkar entries, and identical texts appear once.
(function(){
  const azkar=window.AzkarData,dua=window.DuaData;
  if(!azkar||!dua)return;
  const letters=text=>String(text||'').replace(/[^\u0621-\u064A]/g,'');
  const byText=new Map();
  azkar.entries.forEach(entry=>{if(!byText.has(letters(entry.arabic)))byText.set(letters(entry.arabic),entry)});
  dua.categories.forEach(category=>{
    if(category.id!=='prophetic'&&!azkar.categories.some(c=>c.id===category.id))azkar.categories.push(category);
  });
  const alias={};
  dua.entries.forEach(item=>{
    const categories=item.categories.filter(id=>id!=='prophetic');
    let entry=byText.get(letters(item.arabic));
    if(!entry){
      entry={...item,categories,count:1,dua:true};
      azkar.entries.push(entry);byText.set(letters(item.arabic),entry);
      return;
    }
    alias[item.id]=entry.id;
    entry.categories=[...new Set([...entry.categories,...categories])];
    if(/^Supplication \d+$/.test(entry.title))entry.title=item.title;
    if(categories.includes('quran')){entry.reference=item.reference;entry.url=item.url}
  });
  const idFor=id=>alias[id]||id;

  // Carry over what was saved in the old Dua section.
  try{
    const old=JSON.parse(localStorage.getItem('quranStudioDuaFavourites')||'null');
    if(Array.isArray(old)){
      const kept=JSON.parse(localStorage.getItem('quranStudioAzkarFavourites')||'[]');
      localStorage.setItem('quranStudioAzkarFavourites',JSON.stringify([...new Set([...kept,...old.map(idFor)])]));
      localStorage.removeItem('quranStudioDuaFavourites');
    }
  }catch(_){}
  const ready=(async()=>{
    const records=(await window.QuranLocalStore.all()).filter(r=>r.kind==='creator-audio'&&r.creator==='dua'&&r.blob);
    for(const record of records){
      const itemId=idFor(record.itemId),id='azkar-audio-'+itemId;
      if(!await window.QuranLocalStore.get(id))await window.QuranLocalStore.put({...record,id,creator:'azkar',itemId});
      await window.QuranLocalStore.remove(record.id);
    }
  })().catch(()=>{});
  window.AzkarLibrary={ready,idFor,groups:[
    ['Daily Azkar',['morning','evening','salah','sleep','waking','daily','food','mosque','home']],
    ['Duas by need',['forgiveness','guidance','patience','provision','family','wellbeing','sickness','protection','travel','prayer']],
    ['Collections',['quran','hisnul-muslim']]
  ]};
})();
