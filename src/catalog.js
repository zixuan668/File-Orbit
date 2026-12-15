const catalog = OrbitCategories;
const sceneRows={
  course:['数据资料','图片与素材','参考文献','历史版本','其他附件'],
  thesis:['实验数据','论文插图','文献资料','修改记录','其他附件'],
  design:['源文件','效果图','参考案例','历史版本','设计素材'],
  delivery:['源代码','演示材料','项目文档','历史版本','测试记录'],
  experiment:['实验数据','实验图表','实验方法','历史版本','脚本与环境']
};
const rowsForScene=scene=>scene==='custom'&&preferences.personalCategories?.length?catalog.parse(preferences.personalCategories):
  sceneRows[scene]?catalog.defaults.map((c,i)=>({...c,label:sceneRows[scene][i]})):catalog.parse(preferences.categories||catalog.defaults);
function syncCatalog(){
  if(!project.categories){
    project.categories=rowsForScene(project.scene);
    for(const c of catalog.defaults)if(project.files.some(f=>f.relation===c.id)&&!project.categories.some(r=>r.id===c.id)){
      project.categories=catalog.parse(catalog.defaults);break;
    }
  }
  const rows=project.categories;
  for(const id of Object.keys(labels))if(id!=='main')delete labels[id];
  Object.assign(labels,catalog.labels(rows));
  for(const c of rows)colors[c.id]=c.color;
  if(filter!=='all'&&!Object.hasOwn(labels,filter))filter='all';
  templateQuickNotes=sceneTemplates[project.scene]?.notes||{};
  $('#relation-filter').replaceChildren(new Option('全部材料','all'),...Object.entries(labels).map(([id,label])=>new Option(label,id)));
  $('#relation-filter').value=filter;
}
function applyCatalog(rows,move={}){
  const parsed=catalog.parse(rows);
  commit(()=>{
    for(const f of project.files)if(Object.hasOwn(move,f.relation))f.relation=move[f.relation];
    project.categories=parsed;
  });
  syncCategorySettings();
  $('#preferences-state').textContent='已更新项目分类';
}
function syncCategorySettings(){
  const list=$('#catalog-list');
  if(!project.categories)return;
  const rows=project.categories;
  const names=['文件夹','表格','图片','书籍','历史','文档','链接','勾选','星标'];
  const signature=JSON.stringify(rows);
  $('#wheel-preview').innerHTML=`<svg viewBox="0 0 440 440" aria-label="圆盘分类预览">${wheelMarkup(catalog.sectors(rows),{})}<text x="220" y="228" class="sector-label">主文件</text></svg>`;
  if(list.dataset.signature===signature)return;
  list.dataset.signature=signature;
  list.innerHTML=rows.map((c,i)=>`<div class="catalog-row" data-category-card="${c.id}">
    <button type="button" class="quiet handle" draggable="true" title="拖动排序" aria-label="移动${esc(c.label)}">⠿</button>
    <input type="color" data-field="color" title="分类颜色" aria-label="分类颜色" value="${c.color}">
    <label class="icon-select" style="color:${c.color}">${icon(c.icon)}<select data-field="icon" aria-label="分类图标" title="更换图标">${catalog.icons.map((k,j)=>`<option value="${k}" ${c.icon===k?'selected':''}>${names[j]}</option>`).join('')}</select></label>
    <input aria-label="分类名称" maxlength="12" data-category-label="${c.id}" data-field="label" value="${esc(c.label)}">
    <select data-category-slot="${c.id}" data-field="order" aria-label="显示位置">${rows.map((r,j)=>`<option value="${j}" ${i===j?'selected':''}>${j+1} · ${j>4&&rows.length>6?'更多':'圆盘'}</option>`).join('')}</select>
    <button class="quiet" data-delete="${c.id}" aria-label="删除${esc(c.label)}" title="${c.id==='versions'?'用于保留被替换的主文件':'删除分类'}" ${c.id==='versions'||rows.length<=2?'disabled':''}>${icon('close')}</button></div>`).join('');
}
function setupCategoryEditor(){
  const list=$('#catalog-list'), rows=()=>project.categories;
  const reorder=(key,target)=>{
    const items=rows().slice(),from=items.findIndex(c=>c.id===key);
    if(from<0||from===target)return;
    items.splice(target,0,...items.splice(from,1));applyCatalog(items);
  };
  let dragged=null;
  list.ondragstart=e=>{if(!e.target.matches('.handle')){e.preventDefault();return;}dragged=e.target.closest('.catalog-row').dataset.categoryCard;e.dataTransfer.setData('text/plain',dragged);};
  list.ondragover=e=>{if(dragged){e.stopPropagation();e.preventDefault();list.querySelector('.over')?.classList.remove('over');e.target.closest('.catalog-row')?.classList.add('over');}};
  list.ondragend=()=>{dragged=null;list.querySelector('.over')?.classList.remove('over');};
  list.ondrop=e=>{
    e.stopPropagation();e.preventDefault();
    const row=e.target.closest('.catalog-row');
    if(row&&dragged)reorder(dragged,[...list.children].indexOf(row));list.ondragend();
  };
  list.onchange=e=>{
    const el=e.target,id=el.closest('.catalog-row').dataset.categoryCard,field=el.dataset.field;
    try{
      if(field==='order')return reorder(id,Number(el.value));
      const updated=catalog.parse(rows().map(c=>c.id===id?{...c,[field]:el.value}:c));
      // Retain focus while tabbing between names.
      if(field==='label'){list.dataset.signature=JSON.stringify(updated);el.value=el.value.trim();
        const button=el.closest('.catalog-row').querySelector('[data-delete]');button.setAttribute('aria-label','删除'+el.value);}
      applyCatalog(updated);
    }catch(err){toast(err.message,true);el.value=rows().find(c=>c.id===id)[field];}
  };
  list.onclick=e=>{
    const id=e.target.closest('[data-delete]')?.dataset.delete;
    if(!id)return;
    const remaining=rows().filter(c=>c.id!==id), n=project.files.filter(f=>f.relation===id).length;
    const choices=remaining.map(c=>`<option value="${c.id}" ${c.id==='other'?'selected':''}>${esc(c.label)}</option>`).join('');
    openModal('删除“'+labels[id]+'”',n?`<label class="field">将 ${n} 个文件移至<select id="migrate-category">${choices}</select></label>`:'<p>此分类没有文件。</p>','<button class="secondary" id="keep-category">取消</button><button class="primary" id="delete-category">确认删除</button>');
    $('#keep-category').onclick=()=>$('#modal').close();
    $('#delete-category').onclick=()=>{applyCatalog(remaining,{[id]:$('#migrate-category')?.value});$('#modal').close();};
  };
  $('#add-category').onclick=()=>{
    if(rows().length>=24)return toast('最多可设置 24 个分类');
    openModal('新建分类','<label class="field">分类名称<input autofocus id="category-name" maxlength="12" placeholder="例如：访谈录音"></label>','<button id="create-category" class="primary">新建</button>');
    $('#create-category').onclick=()=>{
      try{applyCatalog([...rows(),{id:'c_'+crypto.randomUUID().replaceAll('-',''),label:$('#category-name').value,icon:'folder',color:'#8372b0'}]);$('#modal').close();list.lastChild.scrollIntoView({block:'nearest'});}
      catch(err){toast(err.message,true);}
    };
    $('#category-name').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')$('#create-category').click();};
  };
  $('#reset-categories').onclick=async()=>{
    if(!await confirmReplace('恢复默认分类','当前项目的自定义分类将重置，额外分类中的文件移至“其他附件”。'))return;
    applyCatalog(catalog.defaults,Object.fromEntries(rows().filter(c=>c.id.startsWith('c_')).map(c=>[c.id,'other'])));
  };
  for(const [id,field] of [['save-template','personalCategories'],['default-categories','categories']]){
    $('#'+id).onclick=async()=>{
      try{
        if(field==='personalCategories'&&preferences.personalCategories?.length&&!await confirmReplace('替换个人模板','将用当前分类替换之前保存的个人模板。'))return;
        applyPreferences(await call('set-preferences',{[field]:rows()}));
        $('#preferences-state').textContent=field==='categories'?'已设为新项目默认分类':'已保存至新建菜单';
      }catch(err){toast(err.message,true);}
    };
  }
  for(const id of ['pick-directory','clear-directory'])$('#'+id).onclick=async()=>{
    try{applyPreferences(await call('export-directory',id==='clear-directory'));}catch(err){toast(err.message,true);}
  };
  $('#minimize-window').onclick=()=>call('window-minimize').catch(e=>toast(e.message,true));
  const bar=$('.topbar');
  let dragStart=null;
  bar.addEventListener('pointerdown',async e=>{
    if(e.button||e.target.closest('button,select,input')||preferences.windowMode!=='workspace'||document.body.classList.contains('is-maximized'))return;
    bar.setPointerCapture(e.pointerId);
    const bounds=await call('window-bounds');
    if(bar.hasPointerCapture(e.pointerId))dragStart={bounds,x:e.screenX,y:e.screenY};
  });
  bar.addEventListener('lostpointercapture',()=>{dragStart=null;});
  bar.addEventListener('pointermove',e=>{
    if(!dragStart||!e.buttons)return;
    const {bounds,x,y}=dragStart;
    call('window-resize',{...bounds,x:bounds.x+e.screenX-x,y:bounds.y+e.screenY-y}).catch(()=>{});
  });
  $('.topbar').addEventListener('dblclick',e=>{if(!e.target.closest('button,select,input')&&preferences.windowMode==='workspace')$('#maximize-window').click();});
}
function moreCategory(callback){
  openModal('更多分类',project.categories.slice(5).map(c=>`<button class="secondary wide" data-more="${c.id}">${icon(c.icon)}${esc(c.label)}</button>`).join(''));
  $('#modal-body').querySelectorAll('[data-more]').forEach(b=>b.onclick=()=>{$('#modal').close();callback(b.dataset.more);});
}
