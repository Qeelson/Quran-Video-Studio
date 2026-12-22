/* Quran data adapter.
 * Text/translation/audio endpoints are fetched at runtime from AlQuran Cloud.
 * Verify the selected edition's attribution and redistribution terms before
 * using its audio in public exports. Do not edit Arabic Quran text.
 */
(() => {
  const API = 'https://api.alquran.cloud/v1';
  const ENGLISH_EDITION = 'en.sahih';
  // Use the Quran Project's GitHub Pages audio mirror. The previous AlQuran Cloud
  // CDN host has had intermittent routing/TLS failures, causing browser fetch() to fail.
  const audioEditions = [
    {id:'1',name:'Mishary Rashid Alafasy'},
    {id:'2',name:'Abu Bakr Al Shatri'},
    {id:'3',name:'Nasser Al Qatami'},
    {id:'4',name:'Yasser Al Dosari'},
    {id:'5',name:'Hani Ar Rifai'}
  ];
  const reciterAPI='https://alfurqan.online/api/v1';
  let availableReciters=audioEditions.slice();
  async function loadReciters(){
    try{
      const response=await fetch(reciterAPI+'/reciters',{cache:'force-cache'});
      if(!response.ok)throw new Error('Reciter directory unavailable ('+response.status+')');
      const payload=await response.json();
      const list=Array.isArray(payload)?payload:(payload.reciters||[]);
      if(!list.length)throw new Error('No reciters returned');
      availableReciters=list.map(item=>({id:String(item.id),name:item.name,arabicName:item.arabicName||''})).filter(item=>item.id&&item.name);
      return availableReciters;
    }catch(error){
      console.warn('Using the backup reciter directory.',error);
      availableReciters=audioEditions.slice();
      return availableReciters;
    }
  }
  async function get(path){
    const response=await fetch(API+path);
    if(!response.ok) throw new Error('Quran data request failed ('+response.status+')');
    const payload=await response.json();
    if(payload.code!==200 || !payload.data) throw new Error(payload.status||'Quran data unavailable');
    return payload.data;
  }
  async function surahs(){return get('/surah');}
  async function verses(surahNumber){
    const [arabic,english]=await Promise.all([
      get('/surah/'+surahNumber),
      get('/surah/'+surahNumber+'/'+ENGLISH_EDITION)
    ]);
    return arabic.ayahs.map((ayah,index)=>({
      number:ayah.number,numberInSurah:ayah.numberInSurah,
      arabic:ayah.text,english:english.ayahs[index]?.text||'',
      juz:ayah.juz,page:ayah.page
    }));
  }
  async function recitation(surahNumber,editionId){
    const edition=availableReciters.find(item=>item.id===String(editionId))||audioEditions.find(item=>item.id===String(editionId));
    if(!edition) throw new Error('Unknown reciter edition. Reload the reciter list and try again.');
    const textData=await get('/surah/'+surahNumber);
    if(!/^\\d+$/.test(String(editionId))){
      const ayahs=(textData.ayahs||[]).map(ayah=>({
        number:ayah.number,numberInSurah:ayah.numberInSurah,
        audioUrl:reciterAPI+'/audio/'+encodeURIComponent(editionId)+'/'+ayah.number,
        audioSecondary:[]
      }));
      if(!ayahs.length)throw new Error('No verses are available for this Surah.');
      return {edition,surahNumber,ayahs};
    }
    let chapterAudio=null;
    try{
      const response=await fetch('https://quranapi.pages.dev/api/'+surahNumber+'.json',{cache:'force-cache'});
      if(response.ok) chapterAudio=await response.json();
    }catch(error){
      console.warn('Alternate recitation index unavailable; using the primary audio mirror.',error);
    }
    const alternate=(chapterAudio?.verseAudio?.[edition.id]?.audios)||[];
    const ayahs=(textData.ayahs||[]).map(ayah=>{
      const item=alternate.find(audio=>audio.url&&(
        audio.url.endsWith('/'+surahNumber+'_'+ayah.numberInSurah+'.mp3') ||
        audio.originalUrl?.endsWith('/'+String(surahNumber).padStart(3,'0')+String(ayah.numberInSurah).padStart(3,'0')+'.mp3')
      ));
      const primary=item?.url||'https://the-quran-project.github.io/Quran-Audio/Data/'+edition.id+'/'+surahNumber+'_'+ayah.numberInSurah+'.mp3';
      const secondary=[item?.originalUrl].filter(url=>typeof url==='string'&&url&&url!==primary);
      return {number:ayah.number,numberInSurah:ayah.numberInSurah,audioUrl:primary,audioSecondary:secondary};
    });
    if(!ayahs.length) throw new Error('No verses are available for this Surah.');
    return {edition,surahNumber,ayahs};
  }
  window.QuranData={surahs,verses,recitation,audioEditions,get availableReciters(){return availableReciters},loadReciters,englishEdition:ENGLISH_EDITION};
})();