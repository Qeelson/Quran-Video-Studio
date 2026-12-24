/* Dua video creator. Preview and export use the shared QuranLocalRenderer engine. */
(function(){
 const $=id=>document.getElementById(id),selected=new Set(),media=[];
 let previewController=null,generatedUrl=null;
 const entries=()=>window.DuaData?.entries||[];
 const categories=()=>window.DuaData?.categories||[];
 const chosen=()=>entries().filter(item=>selected.has(item.id));
 const seconds=()=>Math.max(3,Math.min(30,Number($('dua-video-seconds').value)||7));
 const mediaType=()=>$('dua-video-background').value;
 const settingsKey='quran-studio-dua-studio-settings';
 function status(message,error=false){const el=$('dua-video-export-status');if(el){el.textContent=message;el.style.color=error?'#a34a3b':''}}
 function saveSettings(){
  try{localStorage.setItem(settingsKey,JSON.stringify({selected:[...selected],category:$('dua-video-category').value,aspect:$('dua-video-aspect').value,background:mediaType(),seconds:$('dua-video-seconds').value,style:$('dua-video-style').value,arabicSize:$('dua-video-arabic-size').value,showTitle:$('dua-video-show-title').checked,showTranslation:$('dua-video-show-translation').checked}))}catch(error){}
 }
 function restoreSettings(){
  try{const p=JSON.parse(localStorage.getItem(settingsKey)||'{}');(p.selected||[]).forEach(id=>selected.add(id));['aspect','background','seconds','style','arabicSize'].forEach(key=>{const map={aspect:'dua-video-aspect',background:'dua-video-background',seconds:'dua-video-seconds',style:'dua-video-style',arabicSize:'dua-video-arabic-size'};if(p[key]!=null)$(map[key]).value=p[key]});if(p.showTitle!=null)$('dua-video-show-title').checked=!!p.showTitle;if(p.showTranslation!=null)$('dua-video-show-translation').checked=!!p.showTranslation;return p.category||'all'}catch(error){return 'all'}
 }
 function updateSummary(){const n=chosen().length;$('dua-video-selection-summary').textContent=n+' duas selected · estimated length '+Math.floor(n*seconds()/60)+'m '+(n*seconds()%60)+'s';}
 function slideItems(){return chosen().map(item=>({arabic:item.arabic,english:$('dua-video-show-translation').checked?item.translation:'',title:$('dua-video-show-title').checked?item.title:'',reference:item.reference||'',duration:seconds()}))}
 function showSlide(item,index,total){$('dua-video-arabic').textContent=item.arabic||'';$('dua-video-translation').textContent=item.english||'';$('dua-video-title-preview').textContent=item.title||'';$('dua-video-counter').textContent=(index+1)+' / '+total}
 function updatePreview(){const slides=slideItems();showSlide(slides[0]||{arabic:'Choose a dua to preview'},0,slides.length);const portrait=$('dua-video-aspect').value==='portrait';$('dua-video-canvas').dataset.ratio=portrait?'portrait':'landscape';$('dua-video-aspect-label').textContent=portrait?'9:16':'16:9';$('dua-video-arabic').style.fontSize=$('dua-video-arabic-size').value+'px';updateSummary()}
 function stopPreview(){if(previewController){previewController();previewController=null}$('dua-video-preview').textContent='▶ Preview video';$('dua-video-preview-status').textContent='Preview stopped'}
 function startPreview(){
  const slides=slideItems();if(!slides.length)return status('Select at least one dua.',true);if(!media.length)return status('Choose background media first.',true);
  stopPreview();
  previewController=QuranLocalRenderer.previewSlides({slides,mediaFiles:media,mediaType:mediaType(),canvas:$('dua-video-canvas'),backdrop:$('dua-video-backdrop'),audioFile:$('dua-video-audio').files[0]||null,onSlide:showSlide,onStatus:message=>{$('dua-video-preview-status').textContent=message}});
  $('dua-video-preview').textContent='■ Stop preview';
 }
 async function saveBackgrounds(){
  if(!window.QuranLocalStore)return;
  const kind=mediaType()==='video'?'footage':'background-image';
  for(const file of media){const id='dua-background-'+kind+'-'+file.name+'-'+file.size+'-'+file.lastModified;await QuranLocalStore.put({id,kind,name:file.name,type:file.type,updatedAt:Date.now(),blob:file,creator:'dua'})}
 }
 async function refreshSavedBackgrounds(){
  const host=$('dua-video-saved-backgrounds');if(!host||!window.QuranLocalStore)return;
  const kind=mediaType()==='video'?'footage':'background-image',items=(await QuranLocalStore.all()).filter(item=>item.kind===kind&&item.blob);
  host.replaceChildren();if(!items.length){const p=document.createElement('small');p.textContent='No saved '+(kind==='footage'?'videos':'images')+' yet.';host.append(p);return}
  items.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).forEach(item=>{const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=item.id;const text=document.createElement('span');text.textContent=item.name;label.append(check,text);host.append(label)});
 }
 async function useSavedBackgrounds(){
  const ids=[...$('dua-video-saved-backgrounds').querySelectorAll('input:checked')].map(input=>input.value);if(!ids.length)return status('Select saved backgrounds first.',true);
  const all=await QuranLocalStore.all();const kind=mediaType()==='video'?'footage':'background-image';const files=all.filter(item=>ids.includes(item.id)&&item.kind===kind).map(item=>new File([item.blob],item.name,{type:item.type|| (kind==='footage'?'video/mp4':'image/jpeg')}));
  media.splice(0,media.length,...files);$('dua-video-media-label').textContent=files.length+' saved background file(s) selected.';stopPreview();updatePreview();
 }
 async function nativeDownload(blob,name){
  const plugin=window.Capacitor?.Plugins?.Downloads;if(!plugin)throw new Error('Native Downloads is unavailable in this app build.');
  let saved;for(let start=0;start<blob.size;start+=1048576){const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob.slice(start,start+1048576))});saved=await plugin.saveVideo({name,mimeType:blob.type.split(';')[0],uri:saved?.uri,data:data.slice(data.lastIndexOf(',')+1),done:start+1048576>=blob.size})}
  if(Number(saved?.bytes)!==blob.size)throw new Error('Android could not verify the saved video.');
 }
 async function generate(){
  const slides=slideItems();if(!slides.length)throw new Error('Select at least one dua.');if(!media.length)throw new Error('Choose at least one background file.');
  stopPreview();await saveBackgrounds();
  const result=await QuranLocalRenderer.renderSlides({slides,mediaFiles:media.slice(),mediaType:mediaType(),audioFile:$('dua-video-audio').files[0]||null,options:{aspectRatio:$('dua-video-aspect').value,subtitleStyle:$('dua-video-style').value,showArabic:true,showEnglish:$('dua-video-show-translation').checked,arabicFontSize:Number($('dua-video-arabic-size').value),arabicFontWeight:400,arabicFontFamily:'Amiri, serif',englishFontSize:18,textColor:'#FFFFFF',textPosition:58,surahBannerPosition:'top',surahBannerFontSize:36,sourceVolume:0},onProgress:percent=>status('Rendering Dua video… '+percent+'%')});
  const extension=result.mimeType.startsWith('video/mp4')?'mp4':'webm',filename='dua-video-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+extension;
  await QuranLocalStore.put({id:'dua-export-'+Date.now(),kind:'export',name:filename,type:result.mimeType,updatedAt:Date.now(),blob:result.blob,duration:result.duration,category:'dua'});
  if(generatedUrl)URL.revokeObjectURL(generatedUrl);generatedUrl=URL.createObjectURL(result.blob);
  const host=$('dua-video-download');host.replaceChildren();const link=document.createElement('a');link.className='render-download';link.href=generatedUrl;link.download=filename;link.textContent='⬇ Download Dua video ('+Math.max(1,Math.round(result.blob.size/1048576))+' MB)';
  link.onclick=async event=>{if(window.Capacitor?.isNativePlatform?.()){event.preventDefault();try{await nativeDownload(result.blob,filename);status('Dua video verified in your phone Downloads folder.')}catch(error){status(error.message,true)}}};host.append(link);status('Dua video generated. It is now in My Projects.');
  return result;
 }
 const restoredCategory=restoreSettings();
 categories().forEach(category=>$('dua-video-category').add(new Option(category.name,category.id)));
 $('dua-video-category').value=restoredCategory;
 function renderEntries(){const host=$('dua-video-entries');host.replaceChildren();const category=$('dua-video-category').value;entries().filter(item=>category==='all'||item.categories.includes(category)).forEach(item=>{const label=document.createElement('label');label.className='dua-video-entry-option';const check=document.createElement('input');check.type='checkbox';check.checked=selected.has(item.id);check.addEventListener('change',()=>{check.checked?selected.add(item.id):selected.delete(item.id);saveSettings();updatePreview()});const body=document.createElement('span'),title=document.createElement('b'),detail=document.createElement('small');title.textContent=item.title;detail.textContent=item.translation+' · '+item.reference;body.append(title,detail);label.append(check,body);host.append(label)});if(!host.children.length){const p=document.createElement('p');p.className='hint';p.textContent='No duas in this category.';host.append(p)}updatePreview()}
 $('dua-video-category').addEventListener('change',()=>{saveSettings();renderEntries()});
 $('dua-video-select-all').addEventListener('click',()=>{entries().filter(item=>$('dua-video-category').value==='all'||item.categories.includes($('dua-video-category').value)).forEach(item=>selected.add(item.id));saveSettings();renderEntries()});
 $('dua-video-clear').addEventListener('click',()=>{entries().filter(item=>$('dua-video-category').value==='all'||item.categories.includes($('dua-video-category').value)).forEach(item=>selected.delete(item.id));saveSettings();renderEntries()});
 $('dua-video-media').addEventListener('change',async event=>{media.splice(0,media.length,...Array.from(event.target.files||[]));$('dua-video-media-label').textContent=media.length+' background file(s) selected.';await saveBackgrounds();await refreshSavedBackgrounds();updatePreview()});
 $('dua-video-background').addEventListener('change',async event=>{$('dua-video-media').accept=event.target.value==='video'?'video/*':'image/jpeg,image/png,image/webp';$('dua-video-media').value='';media.length=0;$('dua-video-media-label').textContent=event.target.value==='video'?'Choose one or more videos.':'Choose one or more images.';stopPreview();await refreshSavedBackgrounds();saveSettings()});
 $('dua-video-use-saved').addEventListener('click',useSavedBackgrounds);
 $('dua-video-preview').addEventListener('click',()=>previewController?stopPreview():startPreview());
 $('dua-video-generate').addEventListener('click',async()=>{const button=$('dua-video-generate');button.disabled=true;button.textContent='Rendering…';try{await generate()}catch(error){status(error.message||'Could not generate the Dua video.',true)}finally{button.disabled=false;button.textContent='✦ Generate Dua video'}});
 ['dua-video-aspect','dua-video-seconds','dua-video-style','dua-video-arabic-size','dua-video-show-title','dua-video-show-translation'].forEach(id=>$(id).addEventListener('input',()=>{saveSettings();updatePreview()}));
 ['dua-video-aspect','dua-video-style','dua-video-show-title','dua-video-show-translation'].forEach(id=>$(id).addEventListener('change',()=>{saveSettings();updatePreview()}));
 document.addEventListener('viewchange',event=>{if(event.detail!=='duastudio')stopPreview()});
 renderEntries();refreshSavedBackgrounds().catch(error=>console.warn('Could not load saved Dua backgrounds',error));updatePreview();
})();