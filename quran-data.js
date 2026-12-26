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
  const bundledReciters=[{"id":"abdul-basit-murattal","name":"Abdul Basit Abdul Samad (Murattal)","arabicName":"عبد الباسط عبد الصمد (مرتل)"},{"id":"abdul-basit-mujawwad","name":"Abdul Basit Abdul Samad (Mujawwad)","arabicName":"عبد الباسط عبد الصمد (مجود)"},{"id":"husary","name":"Mahmoud Khalil Al-Hussary","arabicName":"محمود خليل الحصري"},{"id":"husary-mujawwad","name":"Mahmoud Khalil Al-Hussary (Mujawwad)","arabicName":"محمود خليل الحصري (مجود)"},{"id":"minshawy-murattal","name":"Mohamed Siddiq Al-Minshawi (Murattal)","arabicName":"محمد صديق المنشاوي (مرتل)"},{"id":"minshawy-mujawwad","name":"Mohamed Siddiq Al-Minshawi (Mujawwad)","arabicName":"محمد صديق المنشاوي (مجود)"},{"id":"ghamadi","name":"Saad Al-Ghamdi","arabicName":"سعد الغامدي"},{"id":"maher-almuaiqly","name":"Maher Al-Muaiqly","arabicName":"ماهر المعيقلي"},{"id":"muhammad-ayyoub","name":"Muhammad Ayyub","arabicName":"محمد أيوب"},{"id":"abu-bakr-shatri","name":"Abu Bakr Al-Shatri","arabicName":"أبو بكر الشاطري"},{"id":"hani-rifai","name":"Hani Ar-Rifai","arabicName":"هاني الرفاعي"},{"id":"ahmed-al-ajamy","name":"Ahmed ibn Ali al-Ajamy","arabicName":"أحمد بن علي العجمي"},{"id":"nasser-alqatami","name":"Nasser Al-Qatami","arabicName":"ناصر القطامي"},{"id":"mohammad-tablaway","name":"Mohammad al-Tablaway","arabicName":"محمد الطبلاوي"},{"id":"salaah-bukhatir","name":"Salaah AbdulRahman Bukhatir","arabicName":"صلاح عبد الرحمن بخاطر"},{"id":"muhsin-al-qasim","name":"Muhsin Al-Qasim","arabicName":"محسن القاسم"},{"id":"abdullaah-al-juhaynee","name":"Abdullaah Awwaad Al-Juhaynee","arabicName":"عبد الله عواد الجهني"},{"id":"salah-al-budair","name":"Salah Al-Budair","arabicName":"صلاح البدير"},{"id":"abdullah-matroud","name":"Abdullah Matroud","arabicName":"عبد الله مطرود"},{"id":"ahmed-neana","name":"Ahmed Neana","arabicName":"أحمد نعينع"},{"id":"muhammad-abdulkareem","name":"Muhammad Abdul Kareem","arabicName":"محمد عبد الكريم"},{"id":"khalefa-al-tunaiji","name":"Khalefa Al-Tunaiji","arabicName":"خليفة الطنيجي"},{"id":"mahmoud-al-banna","name":"Mahmoud Ali Al-Banna","arabicName":"محمود علي البنا"},{"id":"khaalid-al-qahtaanee","name":"Khaalid Abdullaah Al-Qahtaanee","arabicName":"خالد عبد الله القحطاني"},{"id":"yasser-ad-dussary","name":"Yasser Ad-Dussary","arabicName":"ياسر الدوسري"},{"id":"ali-hajjaj-alsuesy","name":"Ali Hajjaj Al-Suesy","arabicName":"علي حجاج السويسي"},{"id":"sahl-yassin","name":"Sahl Yassin","arabicName":"سهل ياسين"},{"id":"aziz-alili","name":"Aziz Alili","arabicName":"عزيز عليلي"},{"id":"yaser-salamah","name":"Yaser Salamah","arabicName":"ياسر سلامة"},{"id":"akram-alalaqimy","name":"Akram Al-Alaqimy","arabicName":"أكرم العلاقمي"},{"id":"ali-jaber","name":"Ali Jaber","arabicName":"علي جابر"},{"id":"fares-abbad","name":"Fares Abbad","arabicName":"فارس عباد"},{"id":"ayman-sowaid","name":"Ayman Sowaid","arabicName":"أيمن سويد"},{"id":"ibrahim-akhdar","name":"Ibrahim Al-Akhdar","arabicName":"إبراهيم الأخضر"},{"id":"parhizgar","name":"Shahriar Parhizgar","arabicName":"شهریار پرهیزگار"},{"id":"saood-ash-shuraym","name":"Saud Al-Shuraim","arabicName":"سعود الشريم"},{"id":"abdullah-basfar","name":"Abdullah Basfar","arabicName":"عبد الله بصفر"},{"id":"hudhaify","name":"Ali Al-Hudhaify","arabicName":"علي الحذيفي"},{"id":"muhammad-jibreel","name":"Muhammad Jibreel","arabicName":"محمد جبريل"},{"id":"karim-mansoori","name":"Karim Mansoori","arabicName":"كريم منصوري"},{"id":"mustafa-ismail","name":"Mustafa Ismail","arabicName":"مصطفى إسماعيل"},{"id":"warsh-abdul-basit","name":"Abdul Basit (Warsh)","arabicName":"عبد الباسط (ورش)"},{"id":"warsh-ibrahim-aldosary","name":"Ibrahim Al-Dosary (Warsh)","arabicName":"إبراهيم الدوسري (ورش)"},{"id":"warsh-yassin-al-jazaery","name":"Yassin Al-Jazaery (Warsh)","arabicName":"ياسين الجزائري (ورش)"},{"id":"mishary-alafasy","name":"Mishary Rashid Alafasy","arabicName":"مشاري بن راشد العفاسي","source":"everyayah","folder":"Alafasy_128kbps"},{"id":"everyayah-sudais","name":"Abdul Rahman Al-Sudais","arabicName":"عبد الرحمن السديس","source":"everyayah","folder":"Abdurrahmaan_As-Sudais_192kbps"}];
  let availableReciters=bundledReciters.slice();
  const MP3QURAN_API='https://api.mp3quran.net/v4';
  const riwayahTextEditions={
    hafs_an_asim:'hafs',warsh_an_nafi:'warsh',qalun_an_nafi:'qalun',qalun_an_nafi_min_tariq_abi_nashit:'qalun',
    duri_an_abu_amr:'duri',susi_an_abu_amr:'susi',
    shubah_an_asim:'shubah',bazzi_an_ibn_kathir:'bazzi'
  };
  const KHALAF_MUSHAF_URL='https://upload.wikimedia.org/wikipedia/commons/d/d9/%D8%A7%D9%84%D9%85%D8%B5%D8%AD%D9%81_%D8%A8%D8%B1%D9%88%D8%A7%D9%8A%D8%A9_%D8%AE%D9%84%D9%81_%D8%B9%D9%86_%D8%AD%D9%85%D8%B2%D8%A9.pdf';
  const riwayahNames={
    hafs_an_asim:'Hafs an Asim',warsh_an_nafi:'Warsh an Nafi',qalun_an_nafi:'Qalun an Nafi',
    qalun_an_nafi_min_tariq_abi_nashit:'Qalun an Nafi (Abi Nashit)',
    duri_an_abu_amr:'Al-Duri an Abu Amr',susi_an_abu_amr:'Al-Susi an Abu Amr',
    shubah_an_asim:'Shubah an Asim',khalaf_an_hamzah:'Khalaf an Hamzah',
    bazzi_an_ibn_kathir:'Al-Bazzi an Ibn Kathir',qunbul_an_ibn_kathir:'Qunbul an Ibn Kathir',
    hisham_an_ibn_amir:'Hisham an Ibn Amir',ibn_dhakwan_an_ibn_amir:'Ibn Dhakwan an Ibn Amir',
    rawh_an_yakub:'Rawh an Yaqub',ruways_an_yakub:'Ruways an Yaqub'
  };
  const normalizeReciterName=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  async function loadMP3QuranReciters(){
    const additions=[];
    // Check every reciter currently offered by the app, including the live
    // catalogue, rather than a hand-picked subset.
    const targets=[...new Map(availableReciters
      .filter(item=>item.name)
      .map(item=>[normalizeReciterName(item.name),{query:item.name,aliases:[normalizeReciterName(item.name)]}])
    ).values()];
    const checked=new Set();
    let targetIndex=0;
    const inspectTarget=async target=>{
      try{
        const searchResponse=await fetch(MP3QURAN_API+'/reciters?q='+encodeURIComponent(target.query)+'&locale=en',{cache:'force-cache',signal:AbortSignal.timeout?.(12000)});
        if(!searchResponse.ok)return;
        const searchPayload=await searchResponse.json();
        const candidates=Array.isArray(searchPayload.data)?searchPayload.data:[];
        const aliases=target.aliases;
        const reciter=candidates.find(item=>{
          const name=normalizeReciterName(item.name_latin||item.name);
          return aliases.some(alias=>alias===name||name.includes(alias)||alias.includes(name));
        });
        if(!reciter?.code||checked.has(reciter.code))return;
        checked.add(reciter.code);
        const recitationsResponse=await fetch(MP3QURAN_API+'/recitations?reciter='+encodeURIComponent(reciter.code)+'&all=true&locale=en',{cache:'force-cache',signal:AbortSignal.timeout?.(12000)});
        if(!recitationsResponse.ok)return;
        const recitationsPayload=await recitationsResponse.json();
        const recitations=Array.isArray(recitationsPayload.data)?recitationsPayload.data:[];
        const allRiwayahs=[...new Set(recitations.flatMap(recitation=>
          (recitation.riwayahs||[]).map(item=>String(item.code||'').toLowerCase()).filter(Boolean)
        ))];
        // Include every uncommon riwayah found for this reciter; styles do not count.
        for(const recitation of recitations){
          if(!recitation.code||!recitation.has_ayah_timings)continue;
          const riwayahCodes=[...new Set((recitation.riwayahs||[])
            .map(item=>String(item.code||'').toLowerCase()).filter(Boolean)
          )];
          const uncommonRiwayahs=riwayahCodes.filter(code=>code!=='hafs_an_asim')
            .map(code=>riwayahNames[code]||code.replace(/_/g,' '));
          if(!uncommonRiwayahs.length)continue;
          const riwayah=uncommonRiwayahs.join(' + ');
          const latinName=reciter.name_latin||reciter.name;
          const textEdition=riwayahCodes.length===1?(riwayahTextEditions[riwayahCodes[0]]||null):null;
          additions.push({
            id:'mp3quran:'+recitation.code,
            name:latinName+' ['+riwayah+']',
            arabicName:(reciter.name||'')+' ['+riwayah+']',
            source:'mp3quran',recitationCode:recitation.code,riwayahCodes,textEdition,
            mushafUrl:riwayahCodes.includes('khalaf_an_hamzah')?KHALAF_MUSHAF_URL:null,
            coverageSurahs:Array.isArray(recitation.coverage?.surahs)?recitation.coverage.surahs:null
          });
        }
      }catch(error){console.warn('Could not inspect MP3Quran recitations for '+target.query,error)}
    };
    // Keep requests gentle on the public catalogue and avoid a burst of 80+ calls.
    await Promise.all(Array.from({length:Math.min(4,targets.length)},async()=>{
      while(targetIndex<targets.length){
        const target=targets[targetIndex++];
        await inspectTarget(target);
      }
    }));
    const byId=new Map(availableReciters.map(item=>[item.id,item]));
    const identities=new Set(availableReciters.map(item=>normalizeReciterName(item.name)));
    additions.forEach(item=>{
      const identity=normalizeReciterName(item.name);
      if(!identities.has(identity)){byId.set(item.id,item);identities.add(identity)}
    });
    availableReciters=Array.from(byId.values()).sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
    return availableReciters;
  }
  async function loadReciters(){
    // Always start with the complete bundled catalogue, so a blocked directory
    // request never silently reduces the library to the old five reciters.
    availableReciters=bundledReciters.slice();
    addDownloadedReciters();
    for(const host of ['https://alfurqan.online/api/v1','https://api.alfurqan.online/api/v1']){
      try{
        const response=await fetch(host+'/reciters',{cache:'no-store',signal:AbortSignal.timeout?.(8000)});
        if(!response.ok)continue;
        const payload=await response.json();
        const list=Array.isArray(payload)?payload:(payload.reciters||payload.data?.reciters||[]);
        if(list.length>=40){
          const live=list.map(item=>({id:String(item.id),name:item.name,arabicName:item.arabicName||bundledReciters.find(r=>r.id===String(item.id))?.arabicName||''})).filter(item=>item.id&&item.name);
          if(live.length){
            const merged=new Map(bundledReciters.map(item=>[item.id,item]));
            live.forEach(item=>merged.set(item.id,item));
            availableReciters=Array.from(merged.values());
          }
          break;
        }
      }catch(error){console.warn('Could not refresh live reciter catalogue from '+host,error)}
    }
    try{await loadMP3QuranReciters()}catch(error){console.warn('Could not refresh riwayah catalogue',error)}
    addDownloadedReciters();
    availableReciters.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
    return availableReciters;
  }
  async function surahsForReciter(editionId){
    const list=await surahs();
    const edition=availableReciters.find(item=>item.id===String(editionId));
    if(!edition)throw new Error('Unknown reciter.');
    if(edition.source==='mp3quran'){
      if(Array.isArray(edition.coverageSurahs))return list.filter(s=>edition.coverageSurahs.includes(Number(s.number)));
      return [];
    }
    return list;
  }
  async function get(path){
    const response=await fetch(API+path);
    if(!response.ok) throw new Error('Quran data request failed ('+response.status+')');
    const payload=await response.json();
    if(payload.code!==200 || !payload.data) throw new Error(payload.status||'Quran data unavailable');
    return payload.data;
  }
  async function surahs(){
    try{return await get('/surah');}
    catch(error){
      // Offline: use the list saved with the text.
      const saved=await (await window.caches?.open('quran-studio-text'))?.match('./quran-text/surahs');
      if(saved)return saved.json();
      throw error;
    }
  }
  // Reciters with downloads stay listed even when the online catalogue cannot be reached.
  function addDownloadedReciters(){
    try{
      const saved=JSON.parse(localStorage.getItem('quranStudioOfflineReciters')||'[]');
      availableReciters.push(...saved.filter(item=>!availableReciters.some(known=>known.id===item.id)));
    }catch(error){}
  }
  addDownloadedReciters();
  // The chosen reciter is kept by name, so it is there at once next time, even offline.
  function rememberReciter(id){
    const meta=availableReciters.find(item=>item.id===String(id));
    if(!meta)return;
    try{
      const saved=JSON.parse(localStorage.getItem('quranStudioOfflineReciters')||'[]').filter(item=>item.id!==meta.id);
      localStorage.setItem('quranStudioOfflineReciters',JSON.stringify([...saved,meta]));
    }catch(error){}
  }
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
  function textEditionForReciter(editionId){
    const edition=availableReciters.find(item=>item.id===String(editionId));
    if(!edition)return 'hafs';
    if(edition.source==='mp3quran'){
      if(edition.textEdition)return edition.textEdition;
      if(edition.riwayahCodes?.length===1&&edition.riwayahCodes[0]==='hafs_an_asim')return 'hafs';
      return null;
    }
    const rawName=String(edition.name||'').toLowerCase();
    const name=rawName.replace(/[^a-z0-9]/g,'');
    if(name.includes('warsh'))return 'warsh';
    if(name.includes('qalun'))return 'qalun';
    if(name.includes('shubah'))return 'shubah';
    if(name.includes('duri'))return 'duri';
    if(name.includes('susi'))return 'susi';
    if(name.includes('bazzi'))return 'bazzi';
    if(['khalaf','qunbul','hisham','ibndhakwan','rawh','ruways'].some(key=>name.includes(key))||/\[[^\]]+\]/.test(rawName))return null;
    return 'hafs';
  }
  function mushafUrlForReciter(editionId){
    const edition=availableReciters.find(item=>item.id===String(editionId));
    const name=String(edition?.name||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    return edition?.mushafUrl||((edition?.riwayahCodes||[]).includes('khalaf_an_hamzah')||name.includes('khalaf')?KHALAF_MUSHAF_URL:null);
  }
  function parseHafsRefs(value){
    const text=String(value||'').trim();
    const match=text.match(/^(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/);
    if(!match)return [];
    const surah=Number(match[1]),start=Number(match[2]),endSurah=Number(match[3]||match[1]),end=Number(match[4]||match[2]);
    if(surah!==endSurah||end<start||end-start>4)return [];
    return Array.from({length:end-start+1},(_,i)=>({surah,ayah:start+i}));
  }
  async function verses(surahNumber,editionId){
    const textEdition=textEditionForReciter(editionId);
    if(!textEdition){
      const error=new Error('A verified digital Arabic text for this riwayah is not available in our current text collection. We will not substitute Hafs text.');
      error.code='UNSUPPORTED_RIWAYAH_TEXT';
      error.mushafUrl=mushafUrlForReciter(editionId);
      throw error;
    }
    const url='https://text.quran.ws/download?edition='+encodeURIComponent(textEdition)+
      '&format=json&surah='+encodeURIComponent(String(surahNumber))+
      '&fields=surah,ayah,hafs&markers=none&waqf=1&sajdah=1&division=1&sah=1&raised_dot=1&header=0';
    let payload;
    try{
      const response=await fetch(url,{cache:'force-cache',signal:AbortSignal.timeout?.(textEdition==='hafs'?10000:30000)});
      if(!response.ok)throw new Error('Could not load the verified '+textEdition+' Quran text ('+response.status+').');
      payload=await response.json();
      if(!Array.isArray(payload.ayahs)||!payload.ayahs.length)throw new Error('The '+textEdition+' text source returned no verses for this Surah.');
    }catch(error){
      // Only Hafs has a second source. Another riwayah is never replaced with Hafs text.
      if(textEdition!=='hafs')throw error;
      console.warn('Using the backup Hafs text source',error);
      const [arabic,translation]=await Promise.all([get('/surah/'+surahNumber+'/quran-uthmani'),get('/surah/'+surahNumber+'/'+ENGLISH_EDITION)]);
      return arabic.ayahs.map((ayah,index)=>({
        number:ayah.numberInSurah,numberInSurah:ayah.numberInSurah,
        arabic:String(ayah.text||'').replace(/^\uFEFF/,''),english:translation.ayahs?.[index]?.text||'',
        textEdition,juz:ayah.juz??null,page:ayah.page??null
      }));
    }
    const refsByRow=payload.ayahs.map(row=>{const refs=parseHafsRefs(row.hafs);if(!refs.length&&textEdition==='hafs'&&Number(row.ayah)>0)refs.push({surah:Number(row.surah||surahNumber),ayah:Number(row.ayah)});return refs});
    const needed=[...new Set(refsByRow.flat().map(ref=>ref.surah))];
    const translations=new Map();
    await Promise.all(needed.map(async number=>{
      const data=await get('/surah/'+number+'/'+ENGLISH_EDITION);
      translations.set(number,data.ayahs||[]);
    }));
    return payload.ayahs.map((row,index)=>{
      const refs=refsByRow[index];
      const english=refs.map(ref=>translations.get(ref.surah)?.find(item=>Number(item.numberInSurah)===ref.ayah)?.text||'').filter(Boolean).join(' ');
      return {
        number:Number(row.ayah),numberInSurah:Number(row.ayah),
        arabic:String(row.text||''),english:english||(Number(row.ayah)===0?BISMILLAH.english:''),
        textEdition,
        juz:textEdition==='hafs'?(translations.get(refs[0]?.surah)?.find(item=>Number(item.numberInSurah)===refs[0]?.ayah)?.juz??null):null,
        page:textEdition==='hafs'?(translations.get(refs[0]?.surah)?.find(item=>Number(item.numberInSurah)===refs[0]?.ayah)?.page??null):null
      };
    });
  }
  async function recitation(surahNumber,editionId){
    const edition=availableReciters.find(item=>item.id===String(editionId))||audioEditions.find(item=>item.id===String(editionId));
    if(!edition) throw new Error('Unknown reciter edition. Reload the reciter list and try again.');
    if(edition.source==='everyayah'){
      const textData=await get('/surah/'+surahNumber);
      const pad=value=>String(value).padStart(3,'0');
      const base='https://the-quran-project.github.io/Quran-Audio/Data/'+edition.folder+'/';
      const fallback='https://everyayah.com/data/'+edition.folder+'/';
      const ayahs=(textData.ayahs||[]).map(ayah=>({
        number:ayah.number,numberInSurah:ayah.numberInSurah,
        audioUrl:base+pad(surahNumber)+pad(ayah.numberInSurah)+'.mp3',
        audioSecondary:[fallback+pad(surahNumber)+pad(ayah.numberInSurah)+'.mp3']
      }));
      if(!ayahs.length)throw new Error('No verses are available for this Surah.');
      const bismillah=hasBismillah(surahNumber)?{
        number:1,numberInSurah:0,audioUrl:base+'001001.mp3',audioSecondary:[fallback+'001001.mp3']
      }:null;
      return {edition,surahNumber,ayahs,bismillah};
    }
    if(edition.source==='mp3quran'){
      if(Array.isArray(edition.coverageSurahs)&&!edition.coverageSurahs.includes(Number(surahNumber)))throw new Error('This recitation does not have audio for the selected Surah.');
      const code=edition.recitationCode;
      const base=MP3QURAN_API+'/recitations/'+code+'/surahs/'+Number(surahNumber);
      const [audioResponse,timingResponse]=await Promise.all([
        fetch(base,{cache:'force-cache',signal:AbortSignal.timeout?.(30000)}),
        fetch(base+'/ayah-timings',{cache:'force-cache',signal:AbortSignal.timeout?.(20000)})
      ]);
      if(!audioResponse.ok)throw new Error('This recitation audio is not available for the selected Surah.');
      if(!timingResponse.ok)throw new Error('Ayah timing data is not available for this recitation and Surah.');
      const [audioPayload,timingPayload]=await Promise.all([audioResponse.json(),timingResponse.json()]);
      const audioUrl=audioPayload.data?.files?.original?.url;
      const rows=timingPayload.data?.ayahs||timingPayload.data?.timings||timingPayload.ayahs||[];
      if(!audioUrl||!Array.isArray(rows)||!rows.length)throw new Error('The recitation audio or verse timings could not be read.');
      const ayahs=rows.map(row=>{
        const number=Array.isArray(row)?Number(row[0]):Number(row.ayah);
        const start=Array.isArray(row)?Number(row[1]):Number(row.start_ms??row.start);
        const end=Array.isArray(row)?Number(row[2]):Number(row.end_ms??row.end);
        return {numberInSurah:number,audioUrl,audioSecondary:[],segmentStartMs:start,segmentEndMs:end};
      }).filter(item=>item.numberInSurah>0&&Number.isFinite(item.segmentStartMs)&&Number.isFinite(item.segmentEndMs)&&item.segmentEndMs>item.segmentStartMs);
      if(!ayahs.length)throw new Error('No timed verses are available for this recitation.');
      const firstStart=ayahs[0].segmentStartMs;
      const textEdition=textEditionForReciter(editionId);
      const unnumberedFatihaBasmalah=Number(surahNumber)===1&&textEdition!=='hafs'&&firstStart>700;
      const hasSeparateBasmalah=Number(surahNumber)!==9&&(hasBismillah(surahNumber)||unnumberedFatihaBasmalah);
      const bismillah=hasSeparateBasmalah&&firstStart>700?{
        number:1,numberInSurah:0,audioUrl,audioSecondary:[],
        segmentStartMs:0,segmentEndMs:firstStart
      }:null;
      return {edition,surahNumber,ayahs,bismillah};
    }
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
  window.QuranData={rememberReciter,surahs,surahsForReciter,verses,recitation,splitBismillah,hasBismillah,BISMILLAH,audioEditions,get availableReciters(){return availableReciters},loadReciters,englishEdition:ENGLISH_EDITION,textEditionForReciter,mushafUrlForReciter};
})();