// Changes to imported materials are staged until the user confirms the entire batch.
function noteExample(id){
  const examples={main:'本次提交的课程报告最终版',data:'核对报告第三章的问卷统计结果',images:'对应报告中的图 3-2',references:'第二章理论分析的参考依据',versions:'修改前初稿，仅供对照',other:'提交时一并附上的材料'};
  const text=templateQuickNotes[id]?.[0]||examples[id]||'这份材料用于哪个环节？';
  return '例如：'+text;
}
function editInlineNote(node){
  const row=node.closest('.file-row'),file=project.files.find(f=>f.id===row.dataset.id);
  if(!file||$('#inline-note'))return;
  const input=document.createElement('textarea');
  input.id='inline-note';input.rows=2;input.maxLength=4000;input.value=file.note;
  input.placeholder=noteExample(file.relation);input.setAttribute('aria-label','编辑用途说明（选填）');
  input.title='Enter 保存 · Shift+Enter 换行 · Esc 取消';
  const button=row.querySelector('.file-select');
  const area=document.createElement('div');area.className='inline-editor';
  const name=document.createElement('strong');name.textContent=file.name;area.append(name,input);button.hidden=true;button.after(area);
  let finished=false;
  function finish(cancel){
    if(finished)return;
    finished=true;area.remove();button.hidden=false;
    if(!cancel&&input.value!==file.note&&project.files.includes(file)){
      checkpoint();file.note=input.value;persist();
      updateCollectionStatus();renderWheel();renderHandoff();
      if(selected===file.id)renderEditor();
    }
    if(!cancel)renderList();
  }
  input.onkeydown=e=>{
    e.stopPropagation();
    if(e.isComposing)return;
    if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey)){e.preventDefault();finish(e.key==='Escape');}
  };
  input.onclick=e=>e.stopPropagation();
  input.onblur=()=>finish(false);
  input.focus();
}
function offerLocate(files,added=[]){
  const paths=new Set(files.filter(f=>!added.includes(f)).map(f=>f.path.toLowerCase()));
  const file=project.files.find(f=>paths.has(f.path.toLowerCase()));
  if(!file)return;
  $('#toast').append(document.createTextNode(' · '+labels[file.relation]));
  const b=document.createElement('button');b.textContent='定位文件';b.id='locate-existing';
  b.onclick=async()=>{
    if(preferences.windowMode==='floating')await enterWorkspace(file.id);
    filter='all';onlyUnfilled=false;query='';$('#search').value='';statusFilter='all';selected=file.id;render();
    const row=[...document.querySelectorAll('.file-row')].find(x=>x.dataset.id===file.id);
    row?.scrollIntoView({block:'center'});row?.classList.add('located');$('#toast').hidden=true;
  };
  $('#toast').append(b);
}
function firstAttachment(files){
  for(const key of new Set(files.map(f=>f.relation)))$('#wheel [data-relation="'+key+'"]')?.classList.add('received');
  if(files.copies?.length)$('#toast').append(document.createTextNode('\n'+(files.copies.length===1?files.copies[0].name+' 与 '+files.copies[0].source+' 内容相同，均已保留':files.copies.length+' 份内容相同但名称不同，均已保留')));
  else if(files.some(f=>f.relation!=='main'))onceHint('attachment','拖动文件到圆盘或左侧分类即可调整归属');
}
function onceHint(key,message){
  if(localStorage.getItem('hint-'+key)||!$('#action-tour')?.hidden||preferences.windowMode==='floating'||document.body.classList.contains('settings-open'))return;
  localStorage.setItem('hint-'+key,'1');
  if(!$('#toast').hidden)$('#toast').append(document.createTextNode('\n'+message));else toast(message);
}
function decide(title,html,action,id){
  return new Promise(resolve=>{
    let ok=false;
    openModal(title,html,`<button class="secondary" id="import-cancel">取消</button><button class="primary" id="${id}">${action}</button>`);
    $('#import-cancel').onclick=()=>$('#modal').close();
    $('#'+id).onclick=()=>{ok=true;$('#modal').close();};
    $('#modal').addEventListener('close',()=>resolve(ok),{once:true});
  });
}
async function resolveConflicts(fresh){
  if(!fresh.length)return [];
  const incoming=new Set(fresh.map(f=>f.size));
  const pool=[...project.files.filter(f=>incoming.has(f.size)),...fresh],sizes=new Map();
  for(const f of pool)sizes.set(f.size,(sizes.get(f.size)||0)+1);
  const candidates=pool.filter(f=>sizes.get(f.size)>1);
  const batchProject=project;
  const originalFiles=project.files.slice();
  const hashes=candidates.length?await call('compare-files',candidates.map(f=>f.path)):[];
  if(project!==batchProject||originalFiles.length!==project.files.length||originalFiles.some((f,i)=>project.files[i]!==f))throw Error('文件清单已变化，请重新添加');
  const byFile=new Map(candidates.map((f,i)=>[f,hashes[i]]));
  const names=new Map(),content=new Map(),pairs=[],copies=[];
  for(const f of [...project.files,...fresh]){
    const digest=byFile.get(f),name=f.name.toLowerCase(),same=digest&&content.get(digest);
    const old=names.get(name);
    if(same&&!old&&fresh.includes(f))copies.push({source:same.name,name:f.name});
    if(old&&fresh.includes(f)&&!(old.relation==='main'&&f.relation==='main'))pairs.push({f,old,same:!!digest&&digest===byFile.get(old)});
    else{if(digest)content.set(digest,f);names.set(name,f);}
  }
  fresh.copies=copies;
  if(!pairs.length)return [];
  const html=pairs.map(({f,old,same},i)=>`<div class="decision-row"><div><strong>${esc(f.name)}</strong><small>${same?'内容相同':'文件同名'} · ${esc(old.path)}</small><small>新文件 · ${esc(f.path)}</small></div>
    <select aria-label="冲突处理" id="conflict-${i}"><option value="both">保留两份</option><option value="skip">跳过新文件</option>
    ${old.relation!=='main'&&project.files.includes(old)?'<option value="replace">替换项目中的旧文件</option>':''}
    ${f.relation!=='main'?'<option value="history">将新文件归入历史版本</option>':''}</select></div>`).join('');
  if(!await decide('发现相似文件',html,'确认处理','resolve-files'))return null;
  const replacements=[];
  pairs.forEach(({f,old},i)=>{
    const choice=$('#conflict-'+i).value;
    if(choice==='skip')fresh.splice(fresh.indexOf(f),1);
    if(choice==='history')f.relation='versions';
    if(choice==='replace'){replacements.push(old.id);f.note=old.note;f.contributor=old.contributor;}
  });
  return replacements;
}
function applyReplacements(ids){
  if(ids.length)project.files=project.files.filter(f=>!ids.includes(f.id));
}
const extensionOf=f=>f.name.toLowerCase().match(/\.[a-z0-9]{1,12}$/)?.[0];
async function reviewSmart(files){
  const key='smart-rules-'+(project.scene||'default'), rules=JSON.parse(localStorage.getItem(key)||'{}');
  const fallback=labels.other?'other':project.categories.find(c=>c.id!=='versions').id;
  const html=files.map((f,i)=>{
    const ext=extensionOf(f),rule=rules[ext];
    const learned=rule&&Object.hasOwn(labels,rule)&&rule!=='main'&&!['main','versions'].includes(f.relation);
    const target=learned?rule:labels[f.relation]?f.relation:fallback;
    const reason=learned?'沿用上次选择':f.relation==='main'?'建议作为首读文件':f.relation==='versions'?'文件名含版本标记':(ext||'文件名')+' · 建议分类';
    return `<div class="decision-row"><div><strong>${esc(f.name)}</strong><small>${esc(reason)}</small></div><select data-smart="${i}" aria-label="${esc(f.name)}分类">${Object.entries(labels).filter(([id])=>id!=='main'||f.relation==='main').map(([id,label])=>`<option value="${id}" ${id===target?'selected':''}>${esc(label)}</option>`).join('')}</select></div>`;
  }).join('');
  if(!await decide('确认智能分类',html+'<label class="remember-rule"><input type="checkbox" id="remember-rule" checked>记住本次调整的文件类型</label>','确认添加','accept-smart'))return false;
  for(const select of document.querySelectorAll('[data-smart]')){
    const f=files[select.dataset.smart],ext=extensionOf(f);
    if($('#remember-rule').checked&&ext&&select.value!=='main'&&!select.selectedOptions[0].defaultSelected)rules[ext]=select.value;
    f.relation=select.value;
  }
  localStorage.setItem(key,JSON.stringify(rules));return true;
}
