let draggedFileId=null, draggedFileIds=[], previewSequence=0, previewKey='', previewUrl=null;
const previewCache=new Map();
const dropIntent=document.createElement('div');dropIntent.id='drop-intent';dropIntent.hidden=true;dropIntent.setAttribute('role','status');document.body.append(dropIntent);
const previewHost=document.createElement('section');previewHost.id='file-preview';previewHost.hidden=true;document.querySelector('#file-editor').before(previewHost);
function showDropIntent(event,target){
 const count=draggedFileId?draggedFileIds.length:[...event.dataTransfer.items].filter(item=>item.kind==='file').length;
 const message=target.relation==='more'?'选择更多分类':target.relation?`${draggedFileId?'改为':'放入'}${labels[target.relation]}${count?` · ${count} 项`:''}`:'松手后选择分类';
 if(dropIntent.textContent!==message)dropIntent.textContent=message;
 dropIntent.hidden=false;
 const rect=dropIntent.getBoundingClientRect();
 dropIntent.style.left=Math.max(8,Math.min(event.clientX+18,innerWidth-rect.width-8))+'px';
 dropIntent.style.top=Math.max(8,Math.min(event.clientY+18,innerHeight-rect.height-8))+'px';
}

// Only edits and undo get a visual receipt. Typing, filtering and normal renders stay still.
function captureFileState() {
  if (preferences.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  return new Map(project.files.map(({ id, relation, status, note }) => [id, { relation, status, note }]));
}
function highlightFileChanges(before) {
  if (!before) return;
  const incoming = new Set(), outgoing = new Set(), changed = new Set();
  for (const file of project.files) {
    const old = before.get(file.id);
    before.delete(file.id);
    if (old?.relation !== file.relation) {
      incoming.add(file.relation);
      if (old) outgoing.add(old.relation);
    }
    if (old?.relation !== file.relation || old?.status !== file.status || old?.note !== file.note) changed.add(file.id);
  }
  for (const file of before.values()) outgoing.add(file.relation);
  for (const key of new Set([...incoming, ...outgoing])) {
    const state = incoming.has(key) ? 'received' : 'released';
    if (preferences.windowMode !== 'floating') {
      document.querySelector(`#relation-nav [data-filter="${key}"] span`)?.classList.add(state);
      if (preferences.layout === 'list' || wheelCollapsed) {
        if (key === 'main') document.querySelector('#list-main strong')?.classList.add(state);
        continue;
      }
    }
    if (key === 'main') {
      document.querySelector('#main-icon > svg')?.classList.add(state);
    } else {
      document.querySelector(`#wheel .sector.${key}`)?.classList.add(state);
    }
  }
  // A large import needs a single category cue, not hundreds of animated rows.
  if (!changed.size || changed.size > 8 || preferences.windowMode === 'floating') return;
  for (const id of changed) {
    document.querySelector(`#file-list [data-id="${CSS.escape(id)}"]`)?.classList.add('file-changed');
  }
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
 if(!document.querySelector('#file-note'))return;
 let button=document.querySelector('#next-unfilled');
 if(!button){button=document.createElement('button');button.id='next-unfilled';button.className='secondary wide';document.querySelector('#file-note').closest('.field').after(button);}
 const candidates=project.files.filter(f=>f.id!==selected&&!f.note.trim()&&(filter==='all'||f.relation===filter)&&`${f.name} ${f.note} ${f.versionLabel||''} ${f.contributor||''}`.toLowerCase().includes(query.toLowerCase())&&(statusFilter==='all'||(f.relation==='versions'?'history':f.status||'unspecified')===statusFilter));
 button.hidden=!candidates.length;button.disabled=busy||!candidates.length;button.textContent=candidates.length?`下一份无说明 · ${candidates.length}`:'其余材料已添加说明';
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
 exportResult.innerHTML=`<header><strong>导出成功</strong><button class="quiet" id="export-result-close" aria-label="收起导出结果">×</button></header><div class="export-result-name">${esc(result.path.split(/[\\/]/).pop())}</div><div class="export-facts">${result.count} 个文件 · ${formatSize(result.size)}</div><div class="export-result-actions"></div>`;
 exportResult.querySelector('strong').insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path pathLength="1" d="M5 12l4 4L19 6"/></svg>');
 const actions=exportResult.querySelector('.export-result-actions');reveal.hidden=false;reveal.textContent='打开所在文件夹';actions.append(reveal);
 const open=document.createElement('button');open.id='open-export';open.className='secondary';open.textContent='打开文件包';
 open.onclick=()=>call('open-export',result.path).catch(err=>toast(err.message,true));actions.append(open);
 const copy=document.createElement('button');copy.className='secondary';copy.id='copy-export-path';copy.textContent='复制路径';copy.onclick=async()=>{try{await call('copy-text',result.path);toast('文件包路径已复制');}catch(error){toast(error.message,true);}};actions.append(copy);
 document.querySelector('#export-result-close').onclick=()=>{exportResult.hidden=true;document.querySelector('.export-extra').append(reveal);reveal.textContent='在文件夹中查看';};
 const resume=document.createElement('button');resume.className='quiet';resume.textContent='继续整理';resume.onclick=()=>$('#export-result-close').click();actions.append(resume);
 exportResult.hidden=false;
}
