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
  const KHALAF_MUSHAF_URL='https://upload.wikimedia.org/wikipedia/commons/d/d9/%D8%A7%D9%84%D9%85%D8%B5%D8%AD%D9%81_%D8%A8%D8%B1%D9%88%D8%A7%D9%8A%D8%A9_%D8%AE%D9%84%D9%81_%D8%B9%D9%86_%D8%AD%D9%85%D8%B2%D8%A9.pdf';
  // Recitations in other riwayat, from the MP3Quran catalogue (via github.com/risan/quran-json).
  // Each is one audio file per Surah, without verse timing.
  const RIWAYAT=[["Warsh an Nafi (Al-Azraq)",["warsh_an_nafi"],"warsh"],["Warsh an Nafi (Al-Asbahani)",["warsh_an_nafi_asbahani"],null],["Warsh an Nafi",["warsh_an_nafi"],"warsh"],["Qalun an Nafi (Abi Nashit)",["qalun_an_nafi"],"qalun"],["Qalun an Nafi",["qalun_an_nafi"],"qalun"],["Al-Duri an Abu Amr",["duri_an_abu_amr"],"duri"],["Al-Susi an Abu Amr",["susi_an_abu_amr"],"susi"],["Shubah an Asim",["shubah_an_asim"],"shubah"],["Al-Bazzi and Qunbul an Ibn Kathir",["bazzi_an_ibn_kathir","qunbul_an_ibn_kathir"],null],["Al-Bazzi an Ibn Kathir",["bazzi_an_ibn_kathir"],"bazzi"],["Qunbul an Ibn Kathir",["qunbul_an_ibn_kathir"],null],["Khalaf an Hamzah",["khalaf_an_hamzah"],null],["Ibn Dhakwan an Ibn Amir",["ibn_dhakwan_an_ibn_amir"],null],["Hisham an Ibn Amir",["hisham_an_ibn_amir"],null],["Al-Duri an Al-Kisai",["duri_an_al_kisai"],null],["Ruways and Rawh an Yaqub",["ruways_an_yakub","rawh_an_yakub"],null],["Ibn Jammaz an Abi Jafar",["ibn_jammaz_an_abi_jafar"],null]];
  const RIWAYAH_AUDIO=[["104-104","Mohammad Al-Airawy",0,"server6.mp3quran.net/earawi/",111],["115-210","Mohammad Abdullkarem",1,"server12.mp3quran.net/m_krm/Rewayat-Warsh-A-n-Nafi-Men-Tariq-Abi-Baker-Alasbahani/",114],["116-117","Mohammad Al-Abdullah",14,"server9.mp3quran.net/abdullah/Rewayat-AlDorai-A-n-Al-Kisa-ai/",114],["116-116","Mohammad Al-Abdullah",8,"server9.mp3quran.net/abdullah/",114],["118-270","Mahmoud Khalil Al-Hussary",4,"server13.mp3quran.net/husr/Rewayat-Qalon-A-n-Nafi/",114],["118-269","Mahmoud Khalil Al-Hussary",5,"server13.mp3quran.net/husr/Rewayat-Aldori-A-n-Abi-Amr/",114],["118-120","Mahmoud Khalil Al-Hussary",2,"server13.mp3quran.net/husr/Rewayat-Warsh-A-n-Nafi/",114],["123-124","Mishary Alafasi",14,"server8.mp3quran.net/afs/Rewayat-AlDorai-A-n-Al-Kisa-ai/",6],["129-196","Muftah Alsaltany",12,"server14.mp3quran.net/muftah_sultany/Rewayat_Ibn-Thakwan-A-n-Ibn-Amer/",114],["129-195","Muftah Alsaltany",7,"server14.mp3quran.net/muftah_sultany/Rewayat_Sho-bah-A-n-Asim/",77],["129-180","Muftah Alsaltany",14,"server14.mp3quran.net/muftah_sultany/Rewayat-AlDorai-A-n-Al-Kisa-ai/",114],["129-129","Muftah Alsaltany",5,"server14.mp3quran.net/muftah_sultany/Rewayat-Aldori-A-n-Abi-Amr/",114],["134-134","Mohammad Saayed",2,"server16.mp3quran.net/m_sayed/Rewayat-Warsh-A-n-Nafi/",114],["138-138","Noreen Mohammad Siddiq",5,"server16.mp3quran.net/nourin_siddig/Rewayat-Aldori-A-n-Abi-Amr/",114],["14-14","Al-Qaria Yassen",2,"server11.mp3quran.net/qari/",114],["151-151","Mahmood AlSheimy",14,"server10.mp3quran.net/sheimy/",114],["16-16","Aloyoon Al-Koshi",2,"server11.mp3quran.net/koshi/",114],["178-178","Ibrahim Aldosari",2,"server10.mp3quran.net/ibrahim_dosri/Rewayat-Warsh-A-n-Nafi/",114],["201-199","Ahmed Al-trabulsi",4,"server10.mp3quran.net/trablsi/",114],["208-208","Addokali Mohammad Alalim",4,"server7.mp3quran.net/dokali/",114],["211-211","Alfateh Alzubair",5,"server6.mp3quran.net/fateh/",114],["21199-10920","Abdelmoujib Benkirane",2,"server16.mp3quran.net/A-Benkirane/Rewayat-Warsh-A-n-Nafi/",114],["212-212","Tareq Abdulgani daawob",4,"server10.mp3quran.net/tareq/",114],["237-287","Marwan Alakri",4,"server16.mp3quran.net/m_akri/Rewayat-Qalon-A-n-Nafi/",114],["26-26","Rasheed Ifrad",2,"server12.mp3quran.net/ifrad/",50],["264-264","Younes Souilass",2,"server16.mp3quran.net/souilass/Rewayat-Warsh-A-n-Nafi/",65],["265-313","Ahmad Deban",16,"server16.mp3quran.net/deban/Rewayat-Ibn-Jammaz-A-n-Abi-Ja-far/",11],["265-312","Ahmad Deban",13,"server16.mp3quran.net/deban/Rewayat-Hesham-A-n-Abi-A-mer/",27],["265-311","Ahmad Deban",11,"server16.mp3quran.net/deban/Rewayat-Khalaf-A-n-Hamzah/",6],["265-310","Ahmad Deban",14,"server16.mp3quran.net/deban/Rewayat-AlDorai-A-n-Al-Kisa-ai/",13],["265-309","Ahmad Deban",6,"server16.mp3quran.net/deban/Rewayat-Assosi-A-n-Abi-Amr/",19],["265-308","Ahmad Deban",12,"server16.mp3quran.net/deban/Rewayat-Ibn-Thakwan-A-n-Ibn-Amer/",33],["265-301","Ahmad Deban",0,"server16.mp3quran.net/deban/Rewayat-Warsh-A-n-Nafi-Men-Tariq-Alazraq/",114],["265-285","Ahmad Deban",5,"server16.mp3quran.net/deban/Rewayat-Aldori-A-n-Abi-Amr/",114],["265-280","Ahmad Deban",4,"server16.mp3quran.net/deban/Rewayat-Qalon-A-n-Nafi/",114],["265-279","Ahmad Deban",9,"server16.mp3quran.net/deban/Rewayat-Albizi-A-n-Ibn-Katheer/",114],["265-278","Ahmad Deban",10,"server16.mp3quran.net/deban/Rewayat-Qunbol-A-n-Ibn-Katheer/",114],["265-276","Ahmad Deban",7,"server16.mp3quran.net/deban/Rewayat-Sho-bah-A-n-Asim/",114],["27-27","Rachid Belalya",2,"server6.mp3quran.net/bl3/Rewayat-Warsh-A-n-Nafi/",114],["272-296","Okasha Kameny",9,"server16.mp3quran.net/okasha/Rewayat-Albizi-A-n-Ibn-Katheer/",114],["272-272","Okasha Kameny",14,"server16.mp3quran.net/okasha/Rewayat-AlDorai-A-n-Al-Kisa-ai/",38],["274-274","Muhammad Abu Sneina",4,"server16.mp3quran.net/sneineh/Rewayat-Qalon-A-n-Nafi/",114],["275-275","Mohammed Al-Amin Qeniwa",4,"server16.mp3quran.net/qeniwa/Rewayat-Qalon-A-n-Nafi/",114],["278-290","Ahmad Issa Al Maasaraawi",15,"server16.mp3quran.net/a_maasaraawi/Rewayat-Rawh-A-n-Yakoob-Alhadrami/",64],["279-291","Ibrahim Kshidan",4,"server16.mp3quran.net/i_kshidan/Rewayat-Qalon-A-n-Nafi/",114],["305-317","Hicham Lharraz",2,"server16.mp3quran.net/H-Lharraz/Rewayat-Warsh-A-n-Nafi/",113],["307-319","Abdelaziz sheim",2,"server16.mp3quran.net/a_sheim/Rewayat-Warsh-A-n-Nafi/",16],["44-45","Salah Alhashim",4,"server12.mp3quran.net/salah_hashim_m/Rewayat-Qalon-A-n-Nafi/",7],["51-52","Abdulbasit Abdulsamad",2,"server7.mp3quran.net/basit/Rewayat-Warsh-A-n-Nafi/",114],["64-65","Abdulrasheed Soufi",6,"server16.mp3quran.net/soufi/Rewayat-Assosi-A-n-Abi-Amr/",114],["64-64","Abdulrasheed Soufi",11,"server16.mp3quran.net/soufi/Rewayat-Khalaf-A-n-Hamzah/",114],["74-305","Ali Alhuthaifi",7,"server9.mp3quran.net/hthfi/Rewayat-Sho-bah-A-n-Asim/",114],["74-75","Ali Alhuthaifi",4,"server9.mp3quran.net/huthifi_qalon/",114],["80-80","Omar Al-Qazabri",2,"server9.mp3quran.net/omar_warsh/",114],["91-91","Waleed Alnaehi",3,"server9.mp3quran.net/waleed/",114],["95-95","Yasser Al-Mazroyee",15,"server9.mp3quran.net/mzroyee/",114]];
  bundledReciters.push(...RIWAYAH_AUDIO.map(([id,name,kind,server,total])=>{
    const [label,riwayahCodes,textEdition]=RIWAYAT[kind];
    return {id:'surah:'+id,baseName:name,name:name+' ['+label+']'+(total<114?' · '+total+' Surahs':''),arabicName:'',source:'mp3quran-surah',
      server:'https://'+server,total,riwayahCodes,textEdition,mushafUrl:riwayahCodes.includes('khalaf_an_hamzah')?KHALAF_MUSHAF_URL:null,coverageSurahs:null};
  }));
  // Verified complete Hafs recordings from MP3Quran. These are whole-Surah files,
  // not verse-timed audio, so they are available in Listen but not video generation.
  bundledReciters.push(
    {id:'surah:raad-al-kurdi-hafs',baseName:'Raad Mohammad Al-Kurdi',name:'Raad Mohammad Al-Kurdi [Hafs an Asim]',arabicName:'رعد محمد الكردي',source:'mp3quran-surah',server:'https://cdn.mp3quran.net/audio/raad-kurdi/r1/',total:114,riwayahCodes:['hafs_an_asim'],textEdition:'hafs',coverageSurahs:null},
    {id:'surah:peshawa-qadir-al-kurdi-hafs',baseName:'Peshawa Qadir Al-Kurdi',name:'Peshawa Qadir Al-Kurdi [Hafs an Asim]',arabicName:'پێشەوا قادر کوردی',source:'mp3quran-surah',server:'https://cdn.mp3quran.net/audio/peshawa-kurdi/r1/',total:114,riwayahCodes:['hafs_an_asim'],textEdition:'hafs',coverageSurahs:null},
    {id:'surah:shirazad-taher-hafs',baseName:'Shirazad Abdulrahman Taher',name:'Shirazad Abdulrahman Taher [Hafs an Asim]',arabicName:'شيرزاد عبدالرحمن طاهر',source:'mp3quran-surah',server:'https://cdn.mp3quran.net/audio/shirzad-taher/r1/',total:114,riwayahCodes:['hafs_an_asim'],textEdition:'hafs',coverageSurahs:null}
  );
  // Abdul Hadi Al Kurdi: Way2Quran exposes verified per-Surah Hafs MP3s.
  // These files are whole-Surah recordings, not verse-timed video sources.
  bundledReciters.push({
    id:'surah:abdulhadi-al-kurdi-hafs',baseName:'Abdulhadi Al-Kurdi',name:'Abdulhadi Al-Kurdi [Hafs an Asim]',
    arabicName:'عبد الهادي الكردي',source:'mp3quran-surah',
    server:'https://media.way2quran.com/abdul-hadi-al-kurdi/hafs-an-asim/',
    total:114,riwayahCodes:['hafs_an_asim'],textEdition:'hafs',coverageSurahs:null
  });
  // Yusuf Othman Al-Kurdi: only full-Surah files confirmed on the first Way2Quran catalogue page.
  // The other catalogue entries include selected passages, so they are deliberately excluded.
  bundledReciters.push({id:'surah:yusuf-othman-al-kurdi-hafs',baseName:'Yusuf Othman Al-Kurdi',name:'Yusuf Othman Al-Kurdi [Hafs an Asim] · 9 Surahs',
    arabicName:'يوسف عثمان الكردي',source:'mp3quran-surah',server:'https://media.way2quran.com/yusuf-othman-al-kurdi/hafs-an-asim/',
    total:9,surahList:[1,2,8,12,13,14,18,19,20],riwayahCodes:['hafs_an_asim'],textEdition:'hafs',coverageSurahs:null});
    // Mishary Alafasy's Khalaf recordings (18 Surahs), from archive.org.
  bundledReciters.push({id:'surah:alafasy-khalaf',baseName:'Mishary Alafasy',name:'Mishary Alafasy [Khalaf an Hamzah] · 18 Surahs',arabicName:'مشاري العفاسي',
    source:'mp3quran-surah',server:'https://archive.org/download/rabieaa32475347347347347/',total:18,surahList:[19,20,36,37,51,52,53,77,79,85,86,89,91,92,93,95,100,103],
    riwayahCodes:['khalaf_an_hamzah'],textEdition:null,mushafUrl:KHALAF_MUSHAF_URL,coverageSurahs:null});
  // Partial recitations: ask MP3Quran which Surahs they hold.
  let coverage=null;
  async function surahCoverage(){
    coverage=coverage||fetch('https://www.mp3quran.net/api/v3/reciters?language=eng',{signal:AbortSignal.timeout?.(12000)})
      .then(r=>r.json()).then(data=>new Map((data.reciters||[]).flatMap(r=>r.moshaf||[]).map(m=>[m.server,String(m.surah_list).split(',').map(Number)])))
      .catch(()=>{coverage=null;return new Map()});
    return coverage;
  }
  let availableReciters=bundledReciters.slice();
  const MP3QURAN_API='https://api.mp3quran.net/v4';
  const riwayahTextEditions={
    hafs_an_asim:'hafs',warsh_an_nafi:'warsh',qalun_an_nafi:'qalun',qalun_an_nafi_min_tariq_abi_nashit:'qalun',
    duri_an_abu_amr:'duri',susi_an_abu_amr:'susi',
    shubah_an_asim:'shubah',bazzi_an_ibn_kathir:'bazzi'
  };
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
      .map(item=>[normalizeReciterName(item.baseName||item.name),{query:item.baseName||item.name,aliases:[normalizeReciterName(item.baseName||item.name)]}])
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
    // A recitation with verse timing replaces the whole-Surah copy of the same one.
    const identities=new Set(availableReciters.filter(item=>item.source!=='mp3quran-surah').map(item=>normalizeReciterName(item.name)));
    // The same reciter and riwayah is listed once, however each catalogue spells the riwayah.
    const riwayahKey=codes=>(codes||[]).map(code=>code.replace(/_al_/g,'_').replace(/_abu_/g,'_abi_').replace(/[^a-z]/g,'')).sort().join('+');
    const labels=new Map(RIWAYAT.map(([label,codes])=>[riwayahKey(codes),label.replace(/ \(.*\)$/,'')]));
    additions.forEach(item=>{
      const key=riwayahKey(item.riwayahCodes),label=labels.get(key);
      const base=item.name.replace(/\s*\[.*$/,'');
      if(label){item.name=base+' ['+label+']';item.arabicName=item.arabicName.replace(/\[.*\]/,'['+label+']')}
      const twins=[...byId.values()].filter(other=>other.source==='mp3quran-surah'&&riwayahKey(other.riwayahCodes)===key&&normalizeReciterName(other.baseName)===normalizeReciterName(base));
      const held=Array.isArray(item.coverageSurahs)?item.coverageSurahs.length:114;
      // Keep the whole-Surah copy only when it holds more Surahs than the timed one.
      twins.forEach(other=>{if(held>=other.total)byId.delete(other.id)});
      if(held<114)item.name+=' · '+held+' Surahs, verse by verse';
    });
    additions.forEach(item=>{
      const identity=normalizeReciterName(item.name);
      if(!identities.has(identity)){
        byId.set(item.id,item);identities.add(identity)
      }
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
    if(edition.source==='mp3quran-surah'){
      if(edition.total>=114)return list;
      if(edition.surahList)return list.filter(s=>edition.surahList.includes(Number(s.number)));
      const held=(await surahCoverage()).get(edition.server);
      return held?list.filter(s=>held.includes(Number(s.number))):list;
    }
    if(edition.source==='mp3quran'){
      if(Array.isArray(edition.coverageSurahs))return list.filter(s=>edition.coverageSurahs.includes(Number(s.number)));
      return [];
    }
    return list;
  }
  // The Android app carries the text inside it (scripts/bundle-offline.mjs).
  async function bundled(name){
    if(!window.Capacitor?.isNativePlatform?.())return null;
    try{const response=await fetch('./quran-bundle/'+name);return response.ok?await response.json():null}catch(error){return null}
  }
  async function get(path){
    const match=path.match(/^\/surah(?:\/(\d+)(?:\/(quran-uthmani|en\.sahih))?)?$/);
    if(match){
      const saved=await bundled(match[1]?(match[2]===ENGLISH_EDITION?'en-':'ar-')+match[1]+'.json':'surahs.json');
      if(saved)return saved;
    }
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
  const BISMILLAH={arabic:'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',english:'In the name of Allah, the Entirely Merciful, the Especially Merciful.'};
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
    if(edition.source==='mp3quran-surah')return edition.textEdition;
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
    // The copy saved with a download comes first.
    try{
      const kept=await (await window.caches?.open('quran-studio-text'))?.match('./quran-text/surah-pages-'+textEdition+'-'+surahNumber);
      const list=kept&&await kept.json();
      if(Array.isArray(list)&&list.length)return list;
    }catch(error){}
    const inside=await bundled('pages/'+textEdition+'-'+surahNumber+'.json');
    if(inside)return inside;
    if(offline())throw new Error('The text of this Surah is not saved on this phone yet. Download it, or connect to the internet once and open the app.');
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
    if(edition.source==='mp3quran-surah')throw new Error('This recitation is one file per Surah without verse timing. It plays in Listen; choose another reciter for videos and downloads.');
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
  /* ---------- whole-Surah recordings in the video studio ---------- */
  // They need the start and end of each ayah: the reader's own taps first, then
  // MP3Quran's published timings for exactly the same audio folder.
  const AYAH_MARKS='quranStudioAyahMarks',READY_API='https://mp3quran.net/api/v3/ayat_timing';
  const allMarks=()=>{try{return JSON.parse(localStorage.getItem(AYAH_MARKS))||{}}catch(error){return {}}};
  const ayahMarks=(id,surah)=>allMarks()[id+'|'+surah]||{};
  function saveAyahMarks(id,surah,marks){
    const all=allMarks(),key=id+'|'+surah;
    if(Object.keys(marks).length)all[key]=marks;else delete all[key];
    try{localStorage.setItem(AYAH_MARKS,JSON.stringify(all));return true}catch(error){return false}
  }
  const folderKey=url=>String(url||'').toLowerCase().replace(/^https?:\/\/(www\.)?/,'').replace(/\/+$/,'');
  const wholeEdition=id=>availableReciters.find(item=>item.id===String(id)&&item.source==='mp3quran-surah');
  const wholeUrl=(edition,surah)=>edition.server+String(surah).padStart(3,'0')+'.mp3';
  let reads=null,readList=[];
  function readyReads(){
    reads=reads||fetch(READY_API+'/reads',{signal:AbortSignal.timeout?.(12000)})
      .then(response=>{if(!response.ok)throw new Error('timings');return response.json()})
      .then(data=>readList=Array.isArray(data)?data:(data.reads||data.data||[]))
      .catch(()=>{reads=null;return []});
    return reads;
  }
  // MP3Quran moved its files to new addresses. A recitation listed with an old server
  // address is matched by its catalogue number, the second half of its id.
  const readNumber=edition=>/^https:\/\/server\d+\.mp3quran\.net\//.test(edition.server)?Number(String(edition.id).split('-')[1]):0;
  const readFor=(edition,list)=>list.find(read=>folderKey(read.folder_url)===folderKey(edition.server))
    ||list.find(read=>Number(read.id)===readNumber(edition));
  // Kept once found, so a downloaded Surah still has its timing without internet.
  const READY_KEY='quranStudioReadyTimings';
  const keptTimings=()=>{try{return JSON.parse(localStorage.getItem(READY_KEY))||{}}catch(error){return {}}};
  async function readyTiming(edition,surah){
    const key=edition.id+'|'+Number(surah),kept=keptTimings()[key];
    if(kept)return kept;
    const rows=await fetchTiming(edition,surah);
    if(rows){try{localStorage.setItem(READY_KEY,JSON.stringify({...keptTimings(),[key]:rows}))}catch(error){}}
    return rows;
  }
  async function keepTiming(surah,editionId){const edition=wholeEdition(editionId);if(edition)await readyTiming(edition,surah)}
  async function fetchTiming(edition,surah){
    const read=readFor(edition,await readyReads());
    if(!read)return null;
    try{
      const response=await fetch(READY_API+'?surah='+Number(surah)+'&read='+read.id,{cache:'force-cache',signal:AbortSignal.timeout?.(15000)});
      if(!response.ok)return null;
      const data=await response.json();
      const rows=(Array.isArray(data)?data:(data.ayat_timing||data.data||[]))
        .map(row=>({ayah:Number(row.ayah),start:Number(row.start_time),end:Number(row.end_time)}))
        .filter(row=>Number.isFinite(row.ayah)&&row.end>row.start);
      return rows.some(row=>row.ayah>0)?rows:null;
    }catch(error){return null}
  }
  // What the reciter list in the studio says about each recording.
  function studioNote(item){
    if(item.source!=='mp3quran-surah')return '';
    if(!item.textEdition)return 'listen only';
    return readFor(item,readList)||Object.keys(keptTimings()).some(key=>key.startsWith(item.id+'|'))?'ready':'tap to mark';
  }
  const NOT_SAVED='Download this Surah first to use it without internet.';
  const offline=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
  // A downloaded Surah is used from the phone, with or without internet.
  async function studioRecitation(surahNumber,editionId){
    const saved=await window.QuranOffline?.recitation(Number(surahNumber),editionId).catch(()=>null);
    const edition=wholeEdition(editionId);
    if(!saved&&offline())throw new Error(NOT_SAVED);
    if(!edition)return saved||recitation(surahNumber,editionId);
    const audioUrl=saved?(saved.bismillah||saved.ayahs[0]).audioUrl:wholeUrl(edition,surahNumber);
    const track=(number,start,end)=>({numberInSurah:number,audioUrl,audioSecondary:[],segmentStartMs:start,segmentEndMs:end});
    const marked=Object.entries(ayahMarks(edition.id,surahNumber))
      .filter(([,span])=>Number.isFinite(span[1])&&span[1]>span[0])
      .map(([number,span])=>track(Number(number),span[0],span[1])).sort((a,b)=>a.numberInSurah-b.numberInSurah);
    const ready=await readyTiming(edition,surahNumber);
    const rows=new Map((ready||[]).filter(row=>row.ayah>0).map(row=>[row.ayah,track(row.ayah,row.start,row.end)]));
    marked.forEach(item=>rows.set(item.numberInSurah,item));
    if(!rows.size){const error=new Error('This recording needs ayah marks first. Tap “Mark ayahs” under the reciter.');error.needsMarks=true;throw error}
    const ayahs=[...rows.values()].sort((a,b)=>a.numberInSurah-b.numberInSurah);
    const first=ready&&rows.get(1)&&!marked.some(item=>item.numberInSurah===1)?rows.get(1).segmentStartMs:0;
    const bismillah=first>700&&hasBismillah(surahNumber)?track(0,0,first):null;
    return {edition,surahNumber,ayahs,bismillah,partial:!ready};
  }
  /* ---------- one file per Surah ---------- */
  // Listen takes one file for the whole Surah, with MP3Quran's ayah timings for that same folder,
  // instead of one file per ayah. Anything missing or doubtful keeps the ayah files.
  const SURAH_FOLDERS={'mishary-alafasy':'server8.mp3quran.net/afs','everyayah-sudais':'server11.mp3quran.net/sds',
    'saood-ash-shuraym':'server7.mp3quran.net/shur','maher-almuaiqly':'server12.mp3quran.net/maher',
    'husary':'server13.mp3quran.net/husr','minshawy-murattal':'server10.mp3quran.net/minsh',
    'abdul-basit-murattal':'server7.mp3quran.net/basit','yasser-ad-dussary':'server11.mp3quran.net/yasser',
    'ghamadi':'server7.mp3quran.net/s_gmd','abu-bakr-shatri':'server11.mp3quran.net/shatri'};
  async function surahFile(surahNumber,editionId){
    const folder=SURAH_FOLDERS[editionId];
    if(!folder)return null;
    const edition={id:'file:'+editionId,server:'https://'+folder+'/'};
    const [rows,text]=await Promise.all([readyTiming(edition,surahNumber),get('/surah/'+surahNumber)]).catch(()=>[null,null]);
    const total=text?.ayahs?.length,timed=(rows||[]).filter(row=>row.ayah>0).sort((a,b)=>a.ayah-b.ayah);
    // Every ayah must be there once, in order, or the words and voice would part company.
    if(!total||timed.length!==total||timed.some((row,i)=>row.ayah!==i+1||(i&&row.start<timed[i-1].start)))return null;
    const audioUrl=wholeUrl(edition,surahNumber);
    const track=(number,start,end)=>({numberInSurah:number,audioUrl,audioSecondary:[],segmentStartMs:start,segmentEndMs:end});
    const bismillah=timed[0].start>700&&hasBismillah(surahNumber)?track(0,0,timed[0].start):null;
    return {surahNumber,bismillah,ayahs:timed.map(row=>track(row.ayah,row.start,row.end)),surahFile:true};
  }
  window.QuranData={surahFile,bundled,keepTiming,studioRecitation,studioNote,readyReads,ayahMarks,saveAyahMarks,wholeUrl,rememberReciter,surahs,surahsForReciter,verses,recitation,splitBismillah,hasBismillah,BISMILLAH,audioEditions,get availableReciters(){return availableReciters},loadReciters,englishEdition:ENGLISH_EDITION,textEditionForReciter,mushafUrlForReciter};
})();