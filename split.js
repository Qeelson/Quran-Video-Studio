// Long ayahs shown one line at a time, with the translation divided to match.
(function(){
  // Stop signs of the Mushaf: a line may break after them.
  const PAUSE=/[\u06D6-\u06DC]/;
  const letters=text=>String(text).replace(/[^\u0621-\u064A\u0671]/g,'').length;
  // Long vowels marked with madda are held longer.
  const weight=text=>letters(text)+2*(String(text).match(/[\u0653\u06E4]/g)||[]).length;

  function lines(arabic,fits){
    const words=[];
    for(const token of String(arabic||'').trim().split(/\s+/).filter(Boolean)){
      // A sign standing alone stays with the word before it.
      if(!letters(token)&&words.length)words[words.length-1]+=' '+token;else words.push(token);
    }
    const result=[];
    let line=[];
    for(const word of words){
      if(line.length&&!fits([...line,word].join(' '))){
        let cut=line.length;
        for(let i=line.length-1;i>=0;i--)if(PAUSE.test(line[i])){if(i+1>=line.length*.4)cut=i+1;break}
        result.push(line.slice(0,cut));
        line=line.slice(cut);
        if(line.length&&!fits([...line,word].join(' '))){result.push(line);line=[]}
      }
      line.push(word);
    }
    if(line.length)result.push(line);
    // No single word left alone at the end.
    const last=result[result.length-1],before=result[result.length-2];
    if(before&&last.length===1&&before.length>2&&fits([before[before.length-1],...last].join(' ')))last.unshift(before.pop());
    return result.map(part=>part.join(' '));
  }

  // The translation is cut near the same share of the way through, at punctuation where there is some.
  function translation(english,shares){
    const words=String(english||'').trim().split(/\s+/).filter(Boolean);
    const parts=[];
    let from=0,done=0;
    shares.forEach((share,index)=>{
      done+=share;
      const left=shares.length-1-index;
      if(!left){parts.push(words.slice(from).join(' '));return}
      const target=Math.round(done*words.length),reach=Math.max(2,Math.round(words.length/shares.length*.35));
      let cut=target,best=Infinity;
      for(let i=Math.max(from+1,target-reach);i<=Math.min(words.length-left,target+reach);i++){
        if(/[.,;:!?—\]"”]$/.test(words[i-1])&&Math.abs(i-target)<best){best=Math.abs(i-target);cut=i}
      }
      cut=Math.max(from,Math.min(words.length,cut));
      parts.push(words.slice(from,cut).join(' '));
      from=cut;
    });
    return parts;
  }

  // Each word, with any stop sign that follows it.
  const words=text=>lines(text,()=>false);

  // Line breaks by the reciter's pauses and the length of each line, for recitations without word timing.
  function estimate(parts,duration,pauses){
    const total=parts.reduce((sum,part)=>sum+weight(part),0)||1,starts=[0];
    let sum=0,previous=0;
    for(let i=0;i<parts.length-1;i++){
      const share=weight(parts[i])/total;sum+=share;
      const near=pauses.map(p=>p/duration).filter(p=>p>previous+.02&&Math.abs(p-sum)<Math.min(.12,share*.6));
      previous=near.length?near.reduce((a,b)=>Math.abs(b-sum)<Math.abs(a-sum)?b:a):Math.max(sum,previous);
      starts.push(previous);
    }
    return starts.map(start=>start*duration);
  }

  // When each word and line begins, in seconds from the start of the ayah's audio.
  // Your own corrections come first, then the measured word timing, then the estimate.
  function schedule(arabic,fits,timing={}){
    const parts=lines(arabic,fits),grouped=parts.map(words),all=grouped.flat();
    const duration=timing.duration||1,first=[];
    let count=0;for(const group of grouped){first.push(count);count+=group.length}
    let times;
    if(timing.words&&timing.words.length===all.length)times=timing.words.slice();
    else{
      const starts=estimate(parts,duration,timing.pauses||[]);
      times=grouped.flatMap((group,i)=>{
        const from=starts[i],to=i+1<starts.length?starts[i+1]:duration,total=group.reduce((sum,word)=>sum+weight(word),0)||1;
        let done=0;
        return group.map(word=>{const at=from+(to-from)*done/total;done+=weight(word);return at});
      });
    }
    const manual=timing.manual||{},fixed=Object.keys(manual).map(Number).filter(i=>i>=0&&i<all.length).sort((a,b)=>a-b);
    for(const i of fixed){
      times[i]=manual[i];
      // Words around a corrected one never cross it.
      for(let j=i-1;j>=0&&!(j in manual)&&times[j]>times[i];j--)times[j]=times[i];
      for(let j=i+1;j<all.length&&!(j in manual)&&times[j]<times[i];j++)times[j]=times[i];
    }
    for(let i=1;i<times.length;i++)times[i]=Math.max(times[i],times[i-1]);
    return {parts,grouped,words:all,first,times,starts:first.map((word,i)=>i?times[word]:0)};
  }

  // The line (and the word in it) being recited at this moment.
  function at(arabic,english,fits,time=0,timing={}){
    const plan=schedule(arabic,fits,timing),{parts}=plan;
    if(!parts.length)return {arabic:'',english:english||'',index:0,count:0,word:-1,words:[]};
    let index=0;while(index<parts.length-1&&time>=plan.starts[index+1])index++;
    let word=-1;plan.grouped[index].forEach((w,i)=>{if(time>=plan.times[plan.first[index]+i])word=i});
    const total=parts.reduce((sum,part)=>sum+weight(part),0)||1;
    const translated=parts.length>1?translation(english,parts.map(part=>weight(part)/total))[index]:english||'';
    return {arabic:parts[index],english:translated,index,count:parts.length,word,words:plan.grouped[index]};
  }

  // Where the reciter stops for breath, as shares of the given stretch of audio.
  const cache=new WeakMap();
  function pauses(buffer,start,duration){
    let known=cache.get(buffer);if(!known)cache.set(buffer,known=new Map());
    const key=start+':'+duration;if(known.has(key))return known.get(key);
    const data=buffer.getChannelData(0),rate=buffer.sampleRate,step=Math.round(rate*.05),levels=[];
    const end=Math.min(data.length,Math.round((start+duration)*rate));
    for(let i=Math.round(start*rate);i+step<=end;i+=step){
      let sum=0;for(let j=i;j<i+step;j+=4)sum+=data[j]*data[j];
      levels.push(Math.sqrt(sum/(step/4)));
    }
    const loud=[...levels].sort((a,b)=>a-b)[Math.floor(levels.length*.9)]||0,found=[];
    let quiet=0;
    levels.forEach((level,i)=>{
      if(level<loud*.08){quiet++;return}
      // The next line appears as the voice returns.
      if(quiet>=5&&i>quiet)found.push((i-1)/levels.length);
      quiet=0;
    });
    known.set(key,found);
    return found;
  }
  
  // Recordings whose every word has been timed (timings/README.md).
  const TIMED={'mishary-alafasy':'Alafasy_128kbps','everyayah-sudais':'Abdurrahmaan_As-Sudais_192kbps','abdul-basit-murattal':'Abdul_Basit_Murattal_64kbps',
    'abdul-basit-mujawwad':'Abdul_Basit_Mujawwad_128kbps',husary:'Husary_64kbps','minshawy-murattal':'Minshawy_Murattal_128kbps',
    'minshawy-mujawwad':'Minshawy_Mujawwad_192kbps','hani-rifai':'Hani_Rifai_192kbps','abu-bakr-shatri':'Abu_Bakr_Ash-Shaatree_128kbps',
    'mohammad-tablaway':'Mohammad_al_Tablaway_128kbps','saood-ash-shuraym':'Saood_ash-Shuraym_128kbps'};
  // These are played from the very files that were measured.
  const SAME_FILES=['mishary-alafasy','everyayah-sudais'];
  const tables={};
  // One-file recitations with word timing measured on the very same files:
  // github.com/mwiederrecht/quran-timings (CC BY 4.0), fetched Surah by Surah.
  const WORDED={'surah:shirazad-taher-hafs':'shirzad-taher-r1'};
  const WORDED_URL='https://quran.software/timings/v1/recordings/';
  async function worded(url){
    let store;
    try{store=await caches.open('quran-studio-text');const hit=await store.match(url);if(hit)return await hit.json()}catch(error){}
    const response=await fetch(url,{signal:AbortSignal.timeout?.(15000)});
    if(!response.ok)throw new Error('timings');
    try{await store?.put(url,response.clone())}catch(error){}
    return response.json();
  }
  function load(reciter,surah){
    if(WORDED[reciter]){
      const key=reciter+':'+Number(surah);
      if(!(key in tables)){
        tables[key]=null;
        load.pending[key]=worded(WORDED_URL+WORDED[reciter]+'/surahs/'+Number(surah)+'.json').then(data=>tables[key]=data)
          .catch(()=>{delete tables[key];return null});
      }
      return load.pending[key];
    }
    const folder=TIMED[reciter];
    if(!folder)return Promise.resolve(null);
    if(!(folder in tables)){
      tables[folder]=null;
      load.pending[folder]=fetch('./timings/'+folder+'.json').then(r=>r.ok?r.json():null).then(data=>tables[folder]=data)
        .catch(()=>{delete tables[folder];return null});
    }
    return load.pending[folder];
  }
  load.pending={};

  // Where the voice begins and ends in a stretch of audio.
  function voice(buffer,start,duration){
    const data=buffer.getChannelData(0),rate=buffer.sampleRate,step=Math.round(rate*.05);
    const end=Math.min(data.length,Math.round((start+duration)*rate)),levels=[];
    for(let i=Math.round(start*rate);i+step<=end;i+=step){let sum=0;for(let j=i;j<i+step;j+=4)sum+=data[j]*data[j];levels.push(Math.sqrt(sum/(step/4)))}
    const loud=[...levels].sort((a,b)=>a-b)[Math.floor(levels.length*.9)]||0,heard=levels.map(level=>level>=loud*.08);
    return {from:Math.max(0,heard.indexOf(true))*.05,to:(heard.lastIndexOf(true)+1)*.05};
  }

  // A one-file recitation's words are timed from the start of the file; count them from the verse's start.
  function fromFile(reciter,surah,ayah,start){
    const verse=tables[reciter+':'+Number(surah)]?.ayahs?.find(item=>item.ayah===Number(ayah));
    if(!verse?.words?.length)return null;
    const times=Array(Math.max(...verse.words.map(word=>word[0]))).fill(null);
    // Where the reciter goes back over a word, its first time counts.
    for(const [word,from] of verse.words)times[word-1]??=Math.max(0,from/1000-start);
    return [...times.map(time=>time===null?-1:Math.round(time*100)),Math.round((verse.end/1000-start)*100)];
  }

  function measured(reciter,surah,ayah,arabic,buffer,start,duration){
    const row=WORDED[reciter]?fromFile(reciter,surah,ayah,start):tables[TIMED[reciter]]?.[surah+':'+ayah];
    if(!row||!(Number(ayah)>0))return null;
    const times=row.slice(0,-1).map(v=>v<0?null:v/100),end=row[row.length-1]/100;
    // Another copy of the recitation must start and end where the measured one does.
    if(end>duration+(WORDED[reciter]?1.5:.4))return null;
    if(!SAME_FILES.includes(reciter)&&!WORDED[reciter]){
      const heard=voice(buffer,start,duration);
      if(Math.abs(heard.to-end)>1.2||Math.abs(heard.from-(times[0]??0))>.9)return null;
    }
    const count=words(arabic).length,extra=count-times.length;
    // A Bismillah written in front of the verse has no timing of its own.
    const offset=extra===4?4:0;
    if(!offset&&Math.abs(extra)>2)return null;
    const mapped=Array.from({length:count},(_,i)=>{
      if(offset)return i<4?0:times[i-4];
      return times[extra?Math.round(i*(times.length-1)/Math.max(1,count-1)):i];
    });
    for(let i=0;i<mapped.length;i++)if(mapped[i]==null)mapped[i]=i?mapped[i-1]:0;
    return mapped;
  }

  const storeKey=(reciter,surah)=>'quran-studio-lines-v1-'+surah+'-'+reciter;
  function corrections(reciter,surah){try{return JSON.parse(localStorage.getItem(storeKey(reciter,surah))||'{}')||{}}catch(error){return {}}}
  function correct(reciter,surah,ayah,values){
    const all=corrections(reciter,surah);
    if(values&&Object.keys(values).length)all[ayah]=values;else delete all[ayah];
    try{
      if(Object.keys(all).length)localStorage.setItem(storeKey(reciter,surah),JSON.stringify(all));
      else localStorage.removeItem(storeKey(reciter,surah));
      return true;
    }catch(error){return false}
  }

  // Everything known about the timing of one ayah's audio.
  function timing({reciter,surah,ayah,arabic,buffer,start,duration}){
    return {duration,pauses:pauses(buffer,start,duration).map(p=>p*duration),
      words:measured(reciter,surah,ayah,arabic,buffer,start,duration),manual:corrections(reciter,surah)[ayah]||{}};
  }
  window.QuranSplit={timed:reciter=>reciter in TIMED||reciter in WORDED,lines,words,translation,schedule,at,pauses,load,timing,corrections,correct};
})();
