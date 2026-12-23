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
  const bundledReciters=[{"id":"abdul-basit-murattal","name":"Abdul Basit Abdul Samad (Murattal)","arabicName":"عبد الباسط عبد الصمد (مرتل)"},{"id":"abdul-basit-mujawwad","name":"Abdul Basit Abdul Samad (Mujawwad)","arabicName":"عبد الباسط عبد الصمد (مجود)"},{"id":"husary","name":"Mahmoud Khalil Al-Hussary","arabicName":"محمود خليل الحصري"},{"id":"husary-mujawwad","name":"Mahmoud Khalil Al-Hussary (Mujawwad)","arabicName":"محمود خليل الحصري (مجود)"},{"id":"minshawy-murattal","name":"Mohamed Siddiq Al-Minshawi (Murattal)","arabicName":"محمد صديق المنشاوي (مرتل)"},{"id":"minshawy-mujawwad","name":"Mohamed Siddiq Al-Minshawi (Mujawwad)","arabicName":"محمد صديق المنشاوي (مجود)"},{"id":"ghamadi","name":"Saad Al-Ghamdi","arabicName":"سعد الغامدي"},{"id":"maher-almuaiqly","name":"Maher Al-Muaiqly","arabicName":"ماهر المعيقلي"},{"id":"muhammad-ayyoub","name":"Muhammad Ayyub","arabicName":"محمد أيوب"},{"id":"abu-bakr-shatri","name":"Abu Bakr Al-Shatri","arabicName":"أبو بكر الشاطري"},{"id":"hani-rifai","name":"Hani Ar-Rifai","arabicName":"هاني الرفاعي"},{"id":"ahmed-al-ajamy","name":"Ahmed ibn Ali al-Ajamy","arabicName":"أحمد بن علي العجمي"},{"id":"nasser-alqatami","name":"Nasser Al-Qatami","arabicName":"ناصر القطامي"},{"id":"mohammad-tablaway","name":"Mohammad al-Tablaway","arabicName":"محمد الطبلاوي"},{"id":"salaah-bukhatir","name":"Salaah AbdulRahman Bukhatir","arabicName":"صلاح عبد الرحمن بخاطر"},{"id":"muhsin-al-qasim","name":"Muhsin Al-Qasim","arabicName":"محسن القاسم"},{"id":"abdullaah-al-juhaynee","name":"Abdullaah Awwaad Al-Juhaynee","arabicName":"عبد الله عواد الجهني"},{"id":"salah-al-budair","name":"Salah Al-Budair","arabicName":"صلاح البدير"},{"id":"abdullah-matroud","name":"Abdullah Matroud","arabicName":"عبد الله مطرود"},{"id":"ahmed-neana","name":"Ahmed Neana","arabicName":"أحمد نعينع"},{"id":"muhammad-abdulkareem","name":"Muhammad Abdul Kareem","arabicName":"محمد عبد الكريم"},{"id":"khalefa-al-tunaiji","name":"Khalefa Al-Tunaiji","arabicName":"خليفة الطنيجي"},{"id":"mahmoud-al-banna","name":"Mahmoud Ali Al-Banna","arabicName":"محمود علي البنا"},{"id":"khaalid-al-qahtaanee","name":"Khaalid Abdullaah Al-Qahtaanee","arabicName":"خالد عبد الله القحطاني"},{"id":"yasser-ad-dussary","name":"Yasser Ad-Dussary","arabicName":"ياسر الدوسري"},{"id":"ali-hajjaj-alsuesy","name":"Ali Hajjaj Al-Suesy","arabicName":"علي حجاج السويسي"},{"id":"sahl-yassin","name":"Sahl Yassin","arabicName":"سهل ياسين"},{"id":"aziz-alili","name":"Aziz Alili","arabicName":"عزيز عليلي"},{"id":"yaser-salamah","name":"Yaser Salamah","arabicName":"ياسر سلامة"},{"id":"akram-alalaqimy","name":"Akram Al-Alaqimy","arabicName":"أكرم العلاقمي"},{"id":"ali-jaber","name":"Ali Jaber","arabicName":"علي جابر"},{"id":"fares-abbad","name":"Fares Abbad","arabicName":"فارس عباد"},{"id":"ayman-sowaid","name":"Ayman Sowaid","arabicName":"أيمن سويد"},{"id":"ibrahim-akhdar","name":"Ibrahim Al-Akhdar","arabicName":"إبراهيم الأخضر"},{"id":"parhizgar","name":"Shahriar Parhizgar","arabicName":"شهریار پرهیزگار"},{"id":"saood-ash-shuraym","name":"Saud Al-Shuraim","arabicName":"سعود الشريم"},{"id":"abdullah-basfar","name":"Abdullah Basfar","arabicName":"عبد الله بصفر"},{"id":"hudhaify","name":"Ali Al-Hudhaify","arabicName":"علي الحذيفي"},{"id":"muhammad-jibreel","name":"Muhammad Jibreel","arabicName":"محمد جبريل"},{"id":"karim-mansoori","name":"Karim Mansoori","arabicName":"كريم منصوري"},{"id":"mustafa-ismail","name":"Mustafa Ismail","arabicName":"مصطفى إسماعيل"},{"id":"warsh-abdul-basit","name":"Abdul Basit (Warsh)","arabicName":"عبد الباسط (ورش)"},{"id":"warsh-ibrahim-aldosary","name":"Ibrahim Al-Dosary (Warsh)","arabicName":"إبراهيم الدوسري (ورش)"},{"id":"warsh-yassin-al-jazaery","name":"Yassin Al-Jazaery (Warsh)","arabicName":"ياسين الجزائري (ورش)"}];
  let availableReciters=bundledReciters.slice();
  async function loadReciters(){
    // Always start with the complete bundled catalogue, so a blocked directory
    // request never silently reduces the library to the old five reciters.
    availableReciters=bundledReciters.slice();
    for(const host of ['https://alfurqan.online/api/v1','https://api.alfurqan.online/api/v1']){
      try{
        const response=await fetch(host+'/reciters',{cache:'no-store',signal:AbortSignal.timeout?.(8000)});
        if(!response.ok)continue;
        const payload=await response.json();
        const list=Array.isArray(payload)?payload:(payload.reciters||payload.data?.reciters||[]);
        if(list.length>=40){
          const live=list.map(item=>({id:String(item.id),name:item.name,arabicName:item.arabicName||bundledReciters.find(r=>r.id===String(item.id))?.arabicName||''})).filter(item=>item.id&&item.name);
          if(live.length)availableReciters=live;
          break;
        }
      }catch(error){console.warn('Could not refresh live reciter catalogue from '+host,error)}
    }
    return availableReciters;
  }
  async function get(path){
    const response=await fetch(API+path);
    if(!response.ok) throw new Error('Quran data request failed ('+response.status+')');
    const payload=await response.json();
    if(payload.code!==200 || !payload.data) throw new Error(payload.status||'Quran data unavailable');
    return payload.data;
  }
  async function surahs(){return get('/surah');}
  // Every Surah except At-Tawbah (9) opens with the Bismillah. In Al-Fatihah it is
  // verse 1; elsewhere it is shown and recited on its own before verse 1.
  const BISMILLAH={arabic:'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِیمِ',english:'In the name of Allah, the Entirely Merciful, the Especially Merciful.'};
  const hasBismillah=surahNumber=>Number(surahNumber)!==1&&Number(surahNumber)!==9;
  const skeleton=word=>word.normalize('NFD').replace(/[\p{M}\u0640\uFEFF]/gu,'').replace(/ٱ/g,'ا').replace(/[یى]/g,'ي');
  // The source text puts the Bismillah in front of verse 1; take it off, leaving every letter of the verse as it is.
  function splitBismillah(list,surahNumber){
    if(!hasBismillah(surahNumber)||!list.length)return list;
    const words=list[0].arabic.trim().split(/\s+/);
    if(words.length<5||words.slice(0,4).map(skeleton).join(' ')!=='بسم الله الرحمن الرحيم')return list;
    return [{...list[0],arabic:words.slice(4).join(' ')},...list.slice(1)];
  }
  async function verses(surahNumber){
    const [arabic,english]=await Promise.all([
      get('/surah/'+surahNumber),
      get('/surah/'+surahNumber+'/'+ENGLISH_EDITION)
    ]);
    return splitBismillah(arabic.ayahs.map((ayah,index)=>({
      number:ayah.number,numberInSurah:ayah.numberInSurah,
      arabic:ayah.text,english:english.ayahs[index]?.text||'',
      juz:ayah.juz,page:ayah.page
    })),surahNumber);
  }
  async function recitation(surahNumber,editionId){
    const edition=availableReciters.find(item=>item.id===String(editionId))||audioEditions.find(item=>item.id===String(editionId));
    if(!edition) throw new Error('Unknown reciter edition. Reload the reciter list and try again.');
    const textData=await get('/surah/'+surahNumber);
    if(!/^\d+$/.test(String(editionId))){
      const ayahs=(textData.ayahs||[]).map(ayah=>({
        number:ayah.number,numberInSurah:ayah.numberInSurah,
        audioUrl:reciterAPI+'/audio/'+encodeURIComponent(editionId)+'/'+ayah.number,
        audioSecondary:[]
      }));
      if(!ayahs.length)throw new Error('No verses are available for this Surah.');
      const bismillah=hasBismillah(surahNumber)?{number:1,numberInSurah:0,audioUrl:reciterAPI+'/audio/'+encodeURIComponent(editionId)+'/1',audioSecondary:[]}:null;
      return {edition,surahNumber,ayahs,bismillah};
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
    const bismillah=hasBismillah(surahNumber)?{number:1,numberInSurah:0,audioUrl:'https://the-quran-project.github.io/Quran-Audio/Data/'+edition.id+'/1_1.mp3',audioSecondary:[]}:null;
    return {edition,surahNumber,ayahs,bismillah};
  }
  window.QuranData={surahs,verses,recitation,splitBismillah,hasBismillah,BISMILLAH,audioEditions,get availableReciters(){return availableReciters},loadReciters,englishEdition:ENGLISH_EDITION};
})();