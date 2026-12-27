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

  // The line being recited at this point (0 to 1). Boundaries move to the reciter's pauses when one is near.
  function at(arabic,english,fits,progress=0,pauses=[]){
    const parts=lines(arabic,fits);
    if(parts.length<2)return {arabic:parts[0]||'',english:english||'',index:0,count:parts.length};
    const total=parts.reduce((sum,part)=>sum+weight(part),0)||1,shares=parts.map(part=>weight(part)/total);
    let sum=0,index=0,previous=0;
    for(;index<parts.length-1;index++){
      sum+=shares[index];
      const near=pauses.filter(p=>p>previous+.02&&Math.abs(p-sum)<Math.min(.12,shares[index]*.6));
      const boundary=near.length?near.reduce((a,b)=>Math.abs(b-sum)<Math.abs(a-sum)?b:a):Math.max(sum,previous);
      if(progress<boundary)break;
      previous=boundary;
    }
    return {arabic:parts[index],english:translation(english,shares)[index],index,count:parts.length};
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
  window.QuranSplit={lines,translation,at,pauses};
})();
