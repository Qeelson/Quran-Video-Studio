(() => {
'use strict';
const $ = id => document.getElementById(id);
const pdfInput=$('pdf-file'),canvas=$('page-canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),stage=$('page-stage'),overlay=$('crop-overlay');
let pdf=null,pageNumber=1,scale=1,renderTask=null,start=null,selection=null,resultBlob=null;
if(window.pdfjsLib){pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';}
function status(message,error=false){$('extractor-status').textContent=message;$('extractor-status').style.color=error?'#e7a09a':'var(--gold)';}
function setPageControls(){ $('prev-page').disabled=!pdf||pageNumber<=1;$('next-page').disabled=!pdf||pageNumber>=pdf.numPages;$('page-label').textContent=pdf?'Page '+pageNumber+' of '+pdf.numPages:''; }
async function renderPage(){
 if(!pdf)return;
 if(renderTask){try{renderTask.cancel()}catch(e){}}
 const page=await pdf.getPage(pageNumber),base=page.getViewport({scale:1}),available=Math.max(320,stage.clientWidth-20);
 scale=Math.min(2.2,available/base.width);
 const viewport=page.getViewport({scale});
 canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
 canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
 renderTask=page.render({canvasContext:ctx,viewport});
 try{await renderTask.promise}catch(e){if(e.name!=='RenderingCancelledException')throw e;}
 selection=null;overlay.style.display='none';$('make-preview').disabled=true;clearResult();setPageControls();
}
function clearResult(){resultBlob=null;$('download-png').disabled=true;$('result-image').hidden=true;$('result-image').removeAttribute('src');}
pdfInput.addEventListener('change',async()=>{
 const file=pdfInput.files?.[0];if(!file)return;
 if(!window.pdfjsLib){status('PDF renderer failed to load. Check your internet connection.',true);return;}
 try{status('Opening PDF…');const bytes=await file.arrayBuffer();pdf=await pdfjsLib.getDocument({data:bytes}).promise;pageNumber=1;await renderPage();status('PDF ready. Select one ayah on the page.');}
 catch(e){status('Could not open this PDF: '+e.message,true);}
});
$('prev-page').onclick=async()=>{if(pageNumber>1){pageNumber--;await renderPage()}};
$('next-page').onclick=async()=>{if(pdf&&pageNumber<pdf.numPages){pageNumber++;await renderPage()}};
function point(e){const r=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))};}
canvas.addEventListener('pointerdown',e=>{if(!pdf)return;canvas.setPointerCapture(e.pointerId);start=point(e);selection={x:start.x,y:start.y,w:0,h:0};positionOverlay();});
canvas.addEventListener('pointermove',e=>{if(!start)return;const p=point(e);selection={x:Math.min(start.x,p.x),y:Math.min(start.y,p.y),w:Math.abs(p.x-start.x),h:Math.abs(p.y-start.y)};positionOverlay();});
canvas.addEventListener('pointerup',()=>{start=null;if(selection&&selection.w>8&&selection.h>8){$('make-preview').disabled=false;clearResult();}else{selection=null;overlay.style.display='none';$('make-preview').disabled=true;}});
function positionOverlay(){const sx=canvas.clientWidth/canvas.width,sy=canvas.clientHeight/canvas.height;overlay.style.display='block';overlay.style.left=(canvas.offsetLeft+selection.x*sx)+'px';overlay.style.top=(canvas.offsetTop+selection.y*sy)+'px';overlay.style.width=(selection.w*sx)+'px';overlay.style.height=(selection.h*sy)+'px';}
$('reset-crop').onclick=()=>{selection=null;overlay.style.display='none';$('make-preview').disabled=true;clearResult();status('Crop cleared.');};
$('threshold').oninput=()=>{$('threshold-value').textContent=$('threshold').value;};
function removePaper(imageData,tolerance){
 const {data,width,height}=imageData,seen=new Uint8Array(width*height),queue=new Int32Array(width*height),maxDist=tolerance*1.732,soft=Math.max(7,tolerance*.35);
 let head=0,tail=0;
 function near(i){const p=i*4,r=data[p],g=data[p+1],b=data[p+2];return r>205&&g>195&&b>175&&Math.max(r,g,b)-Math.min(r,g,b)<85;}
 function push(i){if(i<0||i>=width*height||seen[i]||!near(i))return;seen[i]=1;queue[tail++]=i;}
 for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
 for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
 while(head<tail){const i=queue[head++],x=i%width,y=(i/width)|0;push(i-1);if(x===0){}push(i+1);push(i-width);push(i+width);}
 for(let i=0;i<seen.length;i++)if(seen[i]){const p=i*4;const brightness=(data[p]+data[p+1]+data[p+2])/3;const alpha=Math.max(0,Math.min(255,Math.round((210-brightness)*255/soft)));data[p+3]=Math.min(data[p+3],alpha);}
 return imageData;
}
$('make-preview').onclick=()=>{
 if(!selection)return;
 try{
  const pad=Math.max(0,Math.min(80,Number($('padding').value)||0)),x=Math.max(0,Math.floor(selection.x)-pad),y=Math.max(0,Math.floor(selection.y)-pad),right=Math.min(canvas.width,Math.ceil(selection.x+selection.w)+pad),bottom=Math.min(canvas.height,Math.ceil(selection.y+selection.h)+pad);
  const w=right-x,h=bottom-y;if(w<2||h<2)throw new Error('Crop is too small.');
  const temp=document.createElement('canvas');temp.width=w;temp.height=h;const t=temp.getContext('2d',{willReadFrequently:true});t.drawImage(canvas,x,y,w,h,0,0,w,h);
  const image=t.getImageData(0,0,w,h);removePaper(image,Number($('threshold').value));t.putImageData(image,0,0);
  temp.toBlob(blob=>{if(!blob){status('Could not create PNG.',true);return;}resultBlob=blob;const url=URL.createObjectURL(blob);$('result-image').src=url;$('result-image').hidden=false;$('download-png').disabled=false;status('Preview ready. Zoom in and inspect all letters and marks before saving.');},'image/png');
 }catch(e){status(e.message,true);}
};
$('download-png').onclick=()=>{
 if(!resultBlob)return;
 const s=String($('surah-number').value||'1').padStart(3,'0'),a=String($('ayah-number').value||'1').padStart(3,'0');
 const url=URL.createObjectURL(resultBlob),link=document.createElement('a');link.href=url;link.download='khalaf-surah-'+s+'-ayah-'+a+'.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
 status('PNG download started. Save one file per ayah and keep the Surah/Ayah numbers accurate.');
};
})();