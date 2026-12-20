/* Quran data adapter.
 * Text/translation/audio endpoints are fetched at runtime from AlQuran Cloud.
 * Verify the selected edition's attribution and redistribution terms before
 * using its audio in public exports. Do not edit Arabic Quran text.
 */
(() => {
  const API = 'https://api.alquran.cloud/v1';
  const ENGLISH_EDITION = 'en.sahih';
  const audioEditions = [
    {id:'ar.alafasy',name:'Mishary Rashid Alafasy'},
    {id:'ar.abdurrahmaansudais',name:'Abdul Rahman Al-Sudais'},
    {id:'ar.mahermuaiqly',name:'Maher Al-Muaiqly'},
    {id:'ar.husary',name:'Mahmoud Khalil Al-Husary'},
    {id:'ar.abdulbasitmurattal',name:'Abdul Basit Abdus Samad'}
  ];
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
    const edition=audioEditions.find(item=>item.id===editionId);
    if(!edition) throw new Error('Unknown reciter edition');
    const data=await get('/surah/'+surahNumber+'/'+editionId);
    const ayahs=(data.ayahs||[]).map(ayah=>({
      number:ayah.number,
      numberInSurah:ayah.numberInSurah,
      audioUrl:ayah.audio || null,
      audioSecondary:Array.isArray(ayah.audioSecondary)?ayah.audioSecondary:[]
    }));
    if(!ayahs.length || ayahs.some(ayah=>!ayah.audioUrl)) throw new Error('Audio URLs are not available for this reciter.');
    return {edition,surahNumber,ayahs};
  }
  window.QuranData={surahs,verses,recitation,audioEditions,englishEdition:ENGLISH_EDITION};
})();