let draggedFileId=null, draggedFileIds=[], previewSequence=0, previewKey='', previewUrl=null;
const previewCache=new Map();
const dropIntent=document.createElement('div');dropIntent.id='drop-intent';dropIntent.hidden=true;dropIntent.setAttribute('role','status');document.body.append(dropIntent);
const previewHost=document.createElement('section');previewHost.id='file-preview';previewHost.hidden=true;document.querySelector('#file-editor').before(previewHost);
function showDropIntent(event,target){
 const count=draggedFileId?draggedFileIds.length:[...event.dataTransfer.items].filter(item=>item.kind==='file').length;
 dropIntent.textContent=target.relation?`${draggedFileId?'改为':'放入'}${labels[target.relation]}${count?` · ${count} 项`:''}`:'松手后选择分类';
 dropIntent.hidden=false;
 const rect=dropIntent.getBoundingClientRect();
 dropIntent.style.left=Math.max(8,Math.min(event.clientX+18,innerWidth-rect.width-8))+'px';
 dropIntent.style.top=Math.max(8,Math.min(event.clientY+18,innerHeight-rect.height-8))+'px';
}
document.addEventListener('dragstart',event=>{
 const item=event.target.closest('[data-drag-file]');if(!item)return;if(busy){event.preventDefault();return;}
 draggedFileId=item.dataset.dragFile;draggedFileIds=typeof bulkSelected!=='undefined'&&bulkSelected.has(draggedFileId)?[...bulkSelected]:[draggedFileId];event.dataTransfer.setData('application/x-file-orbit',draggedFileId);event.dataTransfer.effectAllowed='move';
});
document.addEventListener('dragend',()=>{draggedFileId=null;draggedFileIds=[];clearDrag();});
async function moveDraggedFile(relation){
 const ids=[...draggedFileIds];draggedFileId=null;draggedFileIds=[];
 await changeFileRelations(ids,relation);
}
async function getFilePreview(file){
 const key=file.path+'|'+file.modified+'|'+file.size;
 if(previewCache.has(key))return previewCache.get(key);
 const result=await call('file-preview',file.path);
 // Keep only one result: PDF/image payloads can be large.
 previewCache.clear();previewCache.set(key,result);return result;
}
function clearPreviewUrl(){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}}
async function renderFilePreview(file){
 updateNextNote();
 if(!file){previewSequence++;previewKey='';clearPreviewUrl();previewHost.hidden=true;return;}
 document.querySelector('#file-editor .editor-head').after(previewHost);
 const key=file.id+'|'+file.path+'|'+file.modified+'|'+file.size;
 if(previewKey===key)return;
 previewKey=key;const sequence=++previewSequence;clearPreviewUrl();previewHost.hidden=false;
 requestAnimationFrame(()=>{if(sequence===previewSequence&&!document.activeElement?.closest('#file-editor')&&!document.body.matches('.is-floating, .settings-open')&&!document.querySelector('#modal').open)document.querySelector('#file-editor .editor-head')?.scrollIntoView({block:'start'});});
 previewHost.innerHTML='<details open><summary>文件预览</summary><div class="file-preview-body" role="status">正在读取…</div></details>';
 const body=previewHost.querySelector('.file-preview-body');
 try{
  const result=await getFilePreview(file);if(sequence!==previewSequence)return;
  body.replaceChildren();body.removeAttribute('role');
  if(result.kind==='text'){
   const pre=document.createElement('pre');pre.textContent=result.text;body.append(pre);
   if(result.truncated){const note=document.createElement('p');note.textContent='仅显示前 128 KB';body.append(note);}
  }else if(result.kind==='image'||result.kind==='pdf'){
   const bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0));previewUrl=URL.createObjectURL(new Blob([bytes],{type:result.mime}));
   if(result.kind==='image'){const img=document.createElement('img');img.alt=file.name;img.onerror=()=>{if(sequence===previewSequence)body.textContent='图片无法读取，请用系统程序打开';};img.src=previewUrl;body.append(img);}
   else {const frame=document.createElement('iframe');frame.title='PDF 文件预览';frame.src=previewUrl+'#toolbar=0&navpanes=0&view=FitH';body.append(frame);}
  }else body.textContent=result.message;
 }catch(error){if(sequence===previewSequence){body.textContent='无法预览，请检查原文件或重新定位';previewKey='';}}
}
function updateNextNote(){
 document.querySelectorAll('#wheel .sector').forEach(sector=>{const relation=sector.dataset.relation,files=project.files.filter(f=>f.relation===relation),label=sector.parentElement.querySelector('.sector-sub');if(label)label.textContent=`${files.filter(f=>f.note.trim()).length}/${files.length} 已说明`;});

 if(!document.querySelector('#file-note'))return;
 let button=document.querySelector('#next-unfilled');
 if(!button){button=document.createElement('button');button.id='next-unfilled';button.className='secondary wide';document.querySelector('#file-note').closest('.field').after(button);}
 const candidates=project.files.filter(f=>f.id!==selected&&!f.note.trim()&&(filter==='all'||f.relation===filter)&&`${f.name} ${f.note} ${f.versionLabel||''} ${f.contributor||''}`.toLowerCase().includes(query.toLowerCase())&&(statusFilter==='all'||(f.relation==='versions'?'history':f.status||'unspecified')===statusFilter));
 button.disabled=busy||!candidates.length;button.textContent=candidates.length?`下一份待补说明 · ${candidates.length}`:'没有其他待补说明';
 button.onclick=()=>{if(busy)return;const position=project.files.findIndex(f=>f.id===selected);const next=candidates.find(f=>project.files.indexOf(f)>position)||candidates[0];if(!next)return;selected=next.id;renderList();renderEditor();document.querySelector('#file-note')?.focus();};
}
async function renderMainThumbnail(file){
 const host=document.querySelector('#main-icon');if(!file||! /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name))return;
 try{const result=await getFilePreview(file);if(project.files.find(f=>f.relation==='main')?.id!==file.id||result.kind!=='image')return;const img=document.createElement('img');img.src=`data:${result.mime};base64,${result.data}`;img.alt='';host.replaceChildren(img);}catch{}
}
document.querySelector('#search').addEventListener('input',updateNextNote);
document.querySelector('#status-filter').addEventListener('change',updateNextNote);
document.querySelector('#only-unfilled').addEventListener('change',updateNextNote);
const exportResult=document.createElement('section');exportResult.id='export-result';exportResult.hidden=true;exportResult.setAttribute('role','status');
document.querySelector('.export-area').after(exportResult);
function showExportResult(result){
 const reveal=document.querySelector('#reveal');
 exportResult.innerHTML=`<header><strong>交付包已生成</strong><button class="quiet" id="export-result-close" aria-label="收起导出结果">×</button></header><div class="export-result-name">${esc(result.path.split(/[\\/]/).pop())}</div><div class="export-result-actions"></div>`;
 const actions=exportResult.querySelector('.export-result-actions');reveal.hidden=false;reveal.textContent='查看文件';actions.append(reveal);
 const copy=document.createElement('button');copy.className='secondary';copy.id='copy-export-path';copy.textContent='复制路径';copy.onclick=async()=>{try{await call('copy-text',result.path);toast('文件包路径已复制');}catch(error){toast(error.message,true);}};actions.append(copy);
 document.querySelector('#export-result-close').onclick=()=>{exportResult.hidden=true;document.querySelector('.export-extra').append(reveal);reveal.textContent='在文件夹中查看';};
 exportResult.hidden=false;
}
