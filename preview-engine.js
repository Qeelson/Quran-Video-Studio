(function(){
 const urls=new Map();let activeSequence=[];let activeIndex=-1;let activeVideoUrl=null;
 function stop(){const v=document.getElementById('uploaded-video');if(v)v.pause();activeIndex=-1;document.querySelectorAll('.transition-frame').forEach(n=>n.remove())}
 async function prepare(sequence,onProgress=()=>{}){
  const total=Math.max(1,sequence.length);let done=0;
  for(const item of sequence){
   if(item.kind==='image'){
    let url=urls.get(item.file);if(!url){url=URL.createObjectURL(item.file);urls.set(item.file,url)}
    const probe=new Image();probe.src=url;
    if(probe.decode)await probe.decode();else await new Promise((resolve,reject)=>{probe.onload=resolve;probe.onerror=reject});
   }else{
    const url=URL.createObjectURL(item.file);
    await new Promise((resolve,reject)=>{const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>{URL.revokeObjectURL(url);resolve()};v.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not prepare selected video: '+item.file.name))};v.src=url});
   }
   done++;onProgress(Math.round(done/total*100));
  }
  activeSequence=sequence.slice();return activeSequence;
 }
 function show(index,sequence=activeSequence){
  if(!sequence.length)return;
  activeSequence=sequence;const next=((index%sequence.length)+sequence.length)%sequence.length;
  if(next===activeIndex)return;activeIndex=next;
  const item=sequence[next],canvas=document.getElementById('canvas');if(!canvas)return;
  let image=document.getElementById('image-preview-layer'),video=document.getElementById('uploaded-video');
  const visible=node=>node&&node.style.display!=='none'?node:null;
  const before=window.QuranTransitions?.freeze(canvas,visible(image)||visible(video));
  if(item.kind==='image'){
   if(video){video.pause();video.style.display='none'}
   if(!image){image=document.createElement('img');image.id='image-preview-layer';image.alt='Preview background';image.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';canvas.prepend(image)}
   const url=urls.get(item.file);if(!url)throw new Error('Background image was not prepared: '+item.file.name);
   image.src=url;image.style.display='block';
  }else{
   if(image)image.style.display='none';
   if(!video){video=document.createElement('video');video.id='uploaded-video';video.muted=true;video.loop=true;video.playsInline=true;video.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0';canvas.prepend(video)}
   const key=item.file.name+'-'+item.file.size+'-'+item.file.lastModified;
   if(video.dataset.previewKey!==key){if(activeVideoUrl)URL.revokeObjectURL(activeVideoUrl);activeVideoUrl=URL.createObjectURL(item.file);video.src=activeVideoUrl;video.dataset.previewKey=key;video.load()}
   video.style.display='block';video.currentTime=0;video.play().catch(()=>{});
  }
  window.QuranTransitions?.reveal(before,item.kind==='image'?image:video);
  const empty=canvas.querySelector('.canvas-empty');if(empty)empty.style.display='none';
 }
 window.QuranPreviewEngine={prepare,show,stop};
})();