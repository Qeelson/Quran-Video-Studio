// Line and word timing: check when each line appears, and correct it by ear.
(function(){
  const button=document.getElementById('line-timing-open');
  if(!button)return;
  const make=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node};
  const action=(label,title,run)=>make('button',{type:'button',className:'secondary',textContent:label,title,onclick:run});
  const clock=value=>value.toFixed(1)+'s';

  const ayahSelect=make('select',{id:'line-timing-ayah'}),status=make('p',{className:'fine-print'}),now=make('div',{className:'line-timing-now',dir:'rtl',lang:'ar'});
  const playButton=action('▶ Play','Play this ayah',()=>source?stop():play(0)),slow=make('input',{type:'checkbox'});
  const mode=make('select',{},make('option',{value:'line',textContent:'each line'}),make('option',{value:'word',textContent:'each word'}));
  const tapButton=make('button',{type:'button',className:'primary line-timing-tap',onclick:tap});
  const list=make('div',{className:'line-timing-list'});
  const dialog=make('dialog',{id:'line-timing-dialog',className:'line-timing-dialog'},
    make('div',{className:'line-timing-head'},make('strong',{textContent:'Line & word timing'}),action('Done','Close',()=>dialog.close())),
    make('label',{},'Ayah ',ayahSelect),status,now,
    make('div',{className:'line-timing-play'},playButton,make('label',{},slow,' Slower'),action('Reset ayah','Remove your corrections for this ayah',()=>{manual={};save()})),
    make('label',{},'Tap along for ',mode),tapButton,list);
  document.body.append(dialog);

  let context=null,source=null,frame=0,startedAt=0,startedFrom=0,rate=1,audio=null,plan=null,fits=null,manual={},tapIndex=0,loading=0;
  const reciter=()=>reciterSelect.value,surah=()=>Number(surahSelect.value);
  const position=()=>source?startedFrom+(context.currentTime-startedAt)*rate:0;

  function stop(){
    cancelAnimationFrame(frame);
    if(source){source.onended=null;source.stop();source=null}
    tapIndex=0;playButton.textContent='▶ Play';showTap();highlight(-1);
  }
  async function play(from){
    if(!audio)return;
    stop();await context.resume();
    rate=slow.checked?.7:1;
    source=context.createBufferSource();source.buffer=audio.buffer;source.playbackRate.value=rate;source.connect(context.destination);
    from=Math.max(0,Math.min(from,audio.duration-.05));
    startedAt=context.currentTime;startedFrom=from;
    source.onended=stop;source.start(0,audio.start+from,audio.duration-from);
    playButton.textContent='■ Stop';
    const follow=()=>{
      const time=position();let word=-1;plan.times.forEach((t,i)=>{if(time>=t)word=i});
      highlight(word);frame=requestAnimationFrame(follow);
    };
    follow();
  }

  function highlight(word){
    let line=0;plan?.first.forEach((first,i)=>{if(word>=first)line=i});
    now.replaceChildren(...(plan?.grouped[line]||[]).flatMap((text,i)=>[make('span',{textContent:text,className:plan.first[line]+i===word?'current':''}),' ']));
    [...list.children].forEach((row,i)=>row.classList.toggle('playing',!!source&&i===line));
  }

  // Tap along: the recitation plays and each tap marks where the next line (or word) begins.
  const targets=()=>plan?(mode.value==='word'?plan.words.map((_,i)=>i):plan.first).slice(1):[];
  function showTap(){
    const unit=mode.value==='word'?'word':'line';
    tapButton.textContent=source&&tapIndex?'Tap when '+unit+' '+(tapIndex+1)+' starts':'Start tapping along';
    tapButton.disabled=!targets().length;
  }
  async function tap(){
    const marks=targets();
    if(!source||!tapIndex){await play(0);tapIndex=1;showTap();return}
    manual[marks[tapIndex-1]]=Math.round(position()*100)/100;
    tapIndex++;save();
    if(tapIndex>marks.length){tapIndex=0;status.textContent='All marked. Press Play to check.'}
    showTap();
  }

  function refresh(){
    const timing={...audio.timing,manual};
    plan=QuranSplit.schedule(audio.arabic,fits,timing);
    const edited=Object.keys(manual).length;
    status.textContent=(timing.words&&timing.words.length===plan.words.length?'Timed word by word from the recording.':'Estimated timing: there is no word data for this recitation, so check each line.')
      +(edited?' You corrected '+edited+(edited===1?' word.':' words.'):'');
    const open=new Set([...list.querySelectorAll('details[open]')].map(node=>node.dataset.line));
    list.replaceChildren(...plan.grouped.map((group,line)=>{
      const first=plan.first[line];
      const words=make('details',{},make('summary',{textContent:'Words ('+group.length+')'}),
        ...group.map((word,i)=>row(first+i,word,'line-timing-word')));
      words.dataset.line=line;words.open=open.has(String(line));
      return make('div',{className:'line-timing-row'},row(first,plan.parts[line],'line-timing-line'),words);
    }));
    highlight(-1);showTap();
  }
  // One line or word with its start time and the buttons to move it.
  function row(index,text,className){
    const start=index?plan.times[index]:0;
    const nudge=step=>{manual[index]=Math.round(Math.max(0,Math.min(audio.duration,start+step))*100)/100;save()};
    const controls=make('span',{className:'line-timing-controls'},action('▶','Play from here',()=>play(Math.max(0,start-.15))));
    if(index)controls.append(action('−','Earlier by 0.1s',()=>nudge(-.1)),make('b',{textContent:clock(start)+(index in manual?' ✓':'')}),action('+','Later by 0.1s',()=>nudge(.1)));
    else controls.append(make('b',{textContent:'0.0s'}));
    return make('div',{className},make('span',{textContent:text,dir:'rtl',lang:'ar'}),controls);
  }
  function save(){
    if(!QuranSplit.correct(reciter(),surah(),audio.ayah,manual))status.textContent='This phone would not save the change.';
    refresh();
    queuePreview();
  }

  async function open(ayah){
    stop();const ticket=++loading;
    audio=null;plan=null;list.replaceChildren();now.replaceChildren();tapButton.disabled=true;playButton.disabled=true;
    status.textContent='Loading the recitation…';
    try{
      const [recitation]=await Promise.all([QuranData.studioRecitation(surah(),reciter()),QuranSplit.load(reciter())]);
      const track=recitation.ayahs.find(item=>Number(item.numberInSurah)===ayah);
      if(!track)throw new Error('No audio for this ayah.');
      let buffer=null;
      for(const url of [track.audioUrl,...(track.audioSecondary||[])].filter(Boolean)){
        try{const response=await fetch(url,{mode:'cors',cache:'force-cache'});if(!response.ok)continue;buffer=await context.decodeAudioData(await response.arrayBuffer());break}catch(error){}
      }
      if(ticket!==loading)return;
      if(!buffer)throw new Error('Could not load the recitation audio. Check your connection and try again.');
      const start=Number.isFinite(track.segmentStartMs)?track.segmentStartMs/1000:0,duration=(Number.isFinite(track.segmentEndMs)?track.segmentEndMs/1000:buffer.duration)-start;
      const arabic=lineArabic(ayah);
      // The lines are those of the video being made, at its shape and text size.
      const canvas=document.createElement('canvas'),options=overlayOptions(),portrait=options.aspectRatio==='portrait';
      canvas.width=portrait?720:1280;canvas.height=portrait?1280:720;
      fits=QuranLocalRenderer.drawText(canvas.getContext('2d'),canvas,{arabic,number:ayah},{...options,showArabic:true,oneLine:true}).fits;
      audio={ayah,arabic,buffer,start,duration,timing:QuranSplit.timing({reciter:reciter(),surah:surah(),ayah,arabic,buffer,start,duration})};
      manual={...audio.timing.manual};playButton.disabled=false;
      refresh();
    }catch(error){if(ticket===loading)status.textContent=error.message}
  }

  button.onclick=()=>{
    const range=getVerseSelection();
    const verses=currentVerses.filter(v=>Number(v.numberInSurah)>=range.start&&Number(v.numberInSurah)<=range.end);
    if(!reciter()||!verses.length){setStatus('Choose a reciter and verses first.',true);document.getElementById('line-timing-note').textContent='Choose a reciter and verses first.';return}
    document.getElementById('line-timing-note').textContent='';
    stopContinuousPlayback();
    context=context||new (window.AudioContext||window.webkitAudioContext)();
    ayahSelect.replaceChildren(...verses.map(v=>make('option',{value:v.numberInSurah,textContent:'Verse '+v.numberInSurah})));
    // Start on the longest ayah: the one most likely to need it.
    const longest=verses.reduce((a,b)=>b.arabic.length>a.arabic.length?b:a);
    ayahSelect.value=longest.numberInSurah;
    dialog.showModal();open(Number(longest.numberInSurah));
  };
  ayahSelect.onchange=()=>open(Number(ayahSelect.value));
  mode.onchange=()=>{stop()};
  slow.onchange=()=>{if(source)play(position())};
  dialog.addEventListener('close',()=>{loading++;stop();queuePreview()});
})();
