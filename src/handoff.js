// Optional metadata never changes the original files. Old projects remain readable.
const statusLabels = { unspecified: '未标注', draft: '草稿', needsChanges: '待修改', final: '已定稿' };
let currentShare = null;
const deliveryFiles = () => project.files.filter(f => project.includeHistory !== false || f.relation !== 'versions');
const statusOptions = status => Object.entries(statusLabels).map(([k,v]) => `<option value="${k}" ${k === (status || 'unspecified') ? 'selected' : ''}>${v}</option>`).join('');
function renderHandoff() {
  $('#workspace-title').textContent = project.title && project.title !== '未命名交付包' ? project.title : '整理交付材料';
  const contextMain = project.files.find(f => f.relation === 'main');
  $('#orbit-context-title').textContent = contextMain?.name || '';
  $('.orbit-context').hidden = !contextMain;
  $('#orbit-context-note').textContent = contextMain?.note.trim() || '';
  $('#orbit-context-note').hidden = !contextMain?.note.trim();
  const files = deliveryFiles(), missing = files.filter(f => !f.note.trim()).length;
  const invalid=files.filter(f=>missingIds.has(f.id)).length;
  const label=!contextMain?'文件检查':invalid?invalid+' 份异常':'检查通过';
  $('#check-handoff').innerHTML=icon('check')+label;
  $('#check-handoff').classList.toggle('invalid',!!invalid);
  $('#check-handoff').title='文件检查 · 核对材料是否可读取';
  $('#handoff-status').innerHTML = files.length ? `<span><strong>${files.length - missing} / ${files.length}</strong> 份已写说明</span>` : '';
  $('#include-history').checked = project.includeHistory !== false;
  $('#include-history').disabled = busy;
  $('#only-unfilled').checked = onlyUnfilled;
  $('#status-filter').value = statusFilter;


  $('#batch-notes').disabled = busy || !project.files.length;
  $('#check-handoff').disabled = busy;
  if ($('#copy-summary')) $('#copy-summary').disabled = busy || !project.files.length;
  if ($('#share-link')) {
    $('#share-link').disabled = busy || !project.files.some(f=>f.relation==='main');
    $('#share-link').innerHTML = icon('link') + (currentShare ? '查看只读链接' : '生成只读链接');
  }
  $('#export-summary').textContent = `${files.length} 个文件 · ${formatSize(files.reduce((n,f) => n+f.size,0))}`;
  const main = project.files.find(f => f.relation === 'main');
  const mainStatus = main && statusLabels[main.status] !== '未标注' ? (statusLabels[main.status] || '') : '';
  const mainMeta = main ? [mainStatus, main.versionLabel].filter(Boolean).map(esc).join(' · ') : '';
  $('#list-main').hidden = preferences.layout !== 'list';
  $('#list-main').innerHTML = main ? `<div><small>主文件</small><strong>${esc(main.name)}</strong><span${mainMeta ? '' : ' hidden'}>${mainMeta}</span></div><button class="secondary" id="list-edit-main">编辑主文件</button>` : '<span>先选择本次交付的主文件</span><button class="primary" id="list-add-main">选择主文件</button>';
  if ($('#list-edit-main')) $('#list-edit-main').onclick = () => focusFile(main.id);
  if ($('#list-add-main')) $('#list-add-main').onclick = () => pickFiles('main');
}
function focusFile(id) {
  if(typeof showInspectorTab==='function')showInspectorTab('file');
  if(typeof bulkSelected!=='undefined'){bulkSelected.clear();selectionAnchor=id;}
  if ($('#modal').open) $('#modal').close();
  selected = id; filter = 'all'; onlyUnfilled = false; statusFilter = 'all'; query = ''; $('#search').value = '';
  render(); $('#file-editor').scrollIntoView({ block: 'nearest' }); $('#file-note')?.focus();
}
function savedContributor() {
  try { return (localStorage.getItem('file-orbit:contributor') || '').trim(); } catch { return ''; }
}
function rememberContributor(name) {
  const clean = String(name || '').trim();
  if (!clean) return;
  try { localStorage.setItem('file-orbit:contributor', clean); } catch {}
}
function renderFileMetadata(file) {
  const block = document.createElement('div'); block.className = 'file-metadata-editor';
  const modified = Number.isFinite(file.modified) && file.modified > 0 ? new Date(file.modified).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) : '未记录';
  const currentStatus = file.status || 'unspecified';
  const statusPills = Object.entries(statusLabels).map(([k, v]) => `<button type="button" class="status-pill" data-status="${k}" aria-pressed="${k === currentStatus}">${v}</button>`).join('');
  $('#file-relation').closest('.field').insertAdjacentHTML('afterend', `<div class="status-field"><span class="status-label">文件状态</span><div id="file-status" class="status-pills" role="group" aria-label="文件状态">${statusPills}</div></div>`);
  const lastWho = savedContributor();
  const currentWho = (file.contributor || '').trim();
  const hasOtherEmpty = currentWho && project.files.some(f => f.id !== file.id && !(f.contributor || '').trim());
  const actionsHtml = (!currentWho && lastWho)
    ? `<div class="contributor-actions"><button type="button" class="mini-action" id="fill-contributor">填入“${esc(lastWho)}”</button></div>`
    : hasOtherEmpty
      ? `<div class="contributor-actions"><button type="button" class="mini-action" id="apply-contributor-all">同步整理人到其他未填文件</button></div>`
      : '';
  block.innerHTML = `<div class="metadata-grid"><label class="field">版本号<input id="file-version" maxlength="80" placeholder="v1.0" value="${esc(file.versionLabel || '')}"></label><label class="field">整理人<input id="file-contributor" maxlength="120" placeholder="姓名" value="${esc(file.contributor || '')}"></label></div>${actionsHtml}<p class="setting-note">修改时间：${esc(modified)}</p>`;
  $('#file-editor').append(block);
  $('#file-status').onclick = event => {
    const btn = event.target.closest('[data-status]');
    if (!btn || btn.dataset.status === (file.status || 'unspecified')) return;
    commit(() => { file.status = btn.dataset.status; });
  };
  for (const [id,key] of [['file-version','versionLabel'],['file-contributor','contributor']]) {
    bindLazyCheckpoint($('#'+id), event => {
      file[key] = event.target.value;
      if (key === 'contributor') rememberContributor(event.target.value);
      renderList(); renderHandoff(); persist();
    });
  }
  if ($('#fill-contributor')) $('#fill-contributor').onclick = () => {
    commit(() => { file.contributor = lastWho; });
  };
  if ($('#apply-contributor-all')) $('#apply-contributor-all').onclick = () => {
    commit(() => { project.files.forEach(f => { if (!(f.contributor || '').trim()) f.contributor = currentWho; }); });
    toast(`已将整理人“${currentWho}”同步到未填文件`);
  };
}
function buildShareSummary() {
  const files = deliveryFiles();
  const title = project.title && project.title !== '未命名交付包' ? project.title : '交付材料';
  const lines = [`【${title}】已整理打包（共 ${files.length} 份材料）`];
  if (project.description && project.description.trim()) lines.push(project.description.trim());
  const main = files.find(f => f.relation === 'main');
  if (main) {
    const st = statusLabels[main.status] && main.status !== 'unspecified' ? `（${statusLabels[main.status]}）` : '';
    const ver = main.versionLabel ? ` ${main.versionLabel}` : '';
    const note = main.note.trim() ? ` — ${main.note.trim().replace(/\s+/g, ' ')}` : '';
    lines.push(`▶ 主文件：${main.name}${ver}${st}${note}`);
  }
  for (const {id:key} of project.categories) {
    const group = files.filter(f => f.relation === key);
    if (!group.length) continue;
    lines.push(`· ${labels[key]}（${group.length}）：`);
    for (const f of group.slice(0, 8)) {
      const st = key !== 'versions' && statusLabels[f.status] && f.status !== 'unspecified' ? `（${statusLabels[f.status]}）` : '';
      const note = f.note.trim() ? ` — ${f.note.trim().replace(/\s+/g, ' ')}` : '';
      lines.push(`  - ${f.name}${st}${note}`);
    }
    if (group.length > 8) lines.push(`  - 等其余 ${group.length - 8} 份材料`);
  }
  lines.push('解压后打开「先看这里.html」即可按说明直接查看所有文件。');
  return lines.join('\n');
}
if ($('#copy-summary')) $('#copy-summary').onclick = async () => {
  if (busy || !project.files.length) return;
  try {
    await call('copy-text', buildShareSummary());
    toast('已复制交接摘要，可直接粘贴到微信 / QQ 群');
  } catch (error) { toast(error.message, true); }
};
async function changeLayout(layout) {
  try { applyPreferences(await call('set-layout', layout)); renderHandoff(); }
  catch (error) { toast(error.message,true); }
}


$('#only-unfilled').onchange = event => { onlyUnfilled = event.target.checked; renderList(); };
$('#status-filter').onchange = event => { statusFilter = event.target.value; renderList(); };
$('#include-history').onchange = event => { commit(() => { project.includeHistory = event.target.checked; }); const state = $('#preferences-state'); if (state) state.textContent = '已保存'; };
$('#batch-notes').onclick = openBatchNotes;
function openBatchNotes() {
  if (busy || !project.files.length) return;
  const drafts = project.files.map(f => ({ ...f }));
  let pageIndex = 0, unfilledOnly = false, unfilledIds = null;
  openModal('集中补充用途说明', '', '<button id="batch-cancel" class="secondary">取消</button><button id="batch-save" class="primary">保存全部修改</button>');
  $('#modal').classList.add('batch-modal');
  $('#modal').addEventListener('close', () => $('#modal').classList.remove('batch-modal'), { once: true });
  const syncField = event => {
    const row = event.target.closest('[data-batch-id]'), field = event.target.dataset?.field;
    if (row && ['note', 'status'].includes(field)) {
      const item = drafts.find(f => f.id === row.dataset.batchId);
      if (item) item[field] = event.target.value;
    }
  };
  const draw = () => {
    const visible = drafts.filter(f => !unfilledOnly || unfilledIds.has(f.id)), pages = Math.max(1, Math.ceil(visible.length / 30));
    pageIndex = Math.min(pageIndex, pages - 1);
    $('#modal-body').innerHTML = `<label class="batch-filter"><input id="batch-unfilled" type="checkbox" ${unfilledOnly?'checked':''}> 只看未填说明</label><div class="batch-rows">${visible.slice(pageIndex*30,(pageIndex+1)*30).map(f => `<div class="batch-row" data-batch-id="${esc(f.id)}"><div><strong>${esc(f.name)}</strong><small>${esc(labels[f.relation])}${f.relation==='versions' && project.includeHistory===false?' · 本次不交付':''}</small></div><label><span class="sr-only">${esc(f.name)}用途说明</span><textarea data-field="note" rows="2" maxlength="4000" placeholder="${esc(noteExample(f.relation))}">${esc(f.note)}</textarea></label><label><span class="sr-only">${esc(f.name)}状态</span><select data-field="status">${statusOptions(f.status)}</select></label></div>`).join('') || '<p>没有待补充的文件。</p>'}</div><div class="batch-pagination"><button id="batch-prev" class="secondary" ${!pageIndex?'disabled':''}>上一页</button><span>${pageIndex+1} / ${pages} 页</span><button id="batch-next" class="secondary" ${pageIndex===pages-1?'disabled':''}>下一页</button></div>`;
    $('#batch-unfilled').onchange = event => {
      unfilledOnly = event.target.checked;
      unfilledIds = unfilledOnly ? new Set(drafts.filter(f => !f.note.trim()).map(f => f.id)) : null;
      pageIndex = 0;
      draw();
    };
    $('#batch-prev').onclick = () => { pageIndex--; draw(); };
    $('#batch-next').onclick = () => { pageIndex++; draw(); };
    $('#modal-body').oninput = syncField;
    $('#modal-body').onchange = syncField;
  };
  draw();
  $('#modal').addEventListener('close', () => { $('#modal-body').oninput = null; $('#modal-body').onchange = null; }, { once: true });
  $('#batch-cancel').onclick = () => $('#modal').close();
  $('#batch-save').onclick = () => { commit(() => { const byId=new Map(drafts.map(f=>[f.id,f]));project.files.forEach(f=>{const d=byId.get(f.id);if(d){f.note=d.note;f.status=d.status;}}); });$('#modal').close();toast('已保存全部说明与状态，可撤销'); };
}
async function inspectHandoff() {
  const files = deliveryFiles();
  const check = await call('preflight', { ...project, files });
  const checkedIds = new Set(files.map(f => f.id));
  missingIds = new Set([...missingIds].filter(id => !checkedIds.has(id)).concat(check.missing.map(f => f.id)));
  renderList();renderHandoff();
  return { ...check, files, main: files.find(f=>f.relation==='main'), blank: files.filter(f=>!f.note.trim()) };
}
async function showHandoffCheck() {
  if (busy) return;
  try {
    const result = await inspectHandoff();
    const fileLinks = (items,kind) => items.map(item=>`<div class="check-row"><span><strong>${esc(item.name)}</strong></span><button class="secondary" data-fix="${esc(item.id)}">${kind.startsWith('重新')?'去处理':'查看文件'}</button>${kind.startsWith('重新')?`<button class="quiet" data-discard="${esc(item.id)}">移除</button>`:''}</div>`).join('');
    const changed = result.changedFiles;
    openModal('交付完整性检查', `<div class="check-summary ${!result.main || result.missing.length?'has-errors':''}"><strong>${!result.main?'缺少主文件':result.missing.length?`${result.missing.length} 份文件需要重新定位`:'文件可读取，可以交付'}</strong><p>本次交付 ${result.files.length} 份材料；${project.includeHistory===false?'不包含':'包含'}历史版本。</p></div>${!result.main?'<button id="check-add-main" class="secondary">选择主文件</button>':''}${result.missing.length?'<h3>必须处理：文件无法读取</h3>'+fileLinks(result.missing,'重新定位'):''}${result.blank.length?'<h3>未添加用途说明（选填）</h3>'+fileLinks(result.blank,'说明'):''}${changed.length?'<h3>注意：源文件在添加后更新</h3>'+fileLinks(changed,'导出时会再次确认，使用磁盘上的当前内容'):''}${result.main && result.main.status !== 'final'?'<p class="setting-note">主文件未标为“已定稿”</p>':''}`, '<button class="secondary" id="check-close">返回整理</button>');
    document.querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>{focusFile(b.dataset.fix);});
    document.querySelectorAll('[data-discard]').forEach(b=>b.onclick=()=>{$('#modal').close();removeWorkspaceFiles([b.dataset.discard]);});
    $('#check-close').onclick=()=>$('#modal').close();
    if($('#check-add-main'))$('#check-add-main').onclick=()=>{$('#modal').close();pickFiles('main');};
  } catch(error) { toast(error.message,true); }
}
$('#check-handoff').onclick = showHandoffCheck;
if ($('#cancel-export')) $('#cancel-export').onclick = async () => {
  $('#cancel-export').disabled = true;
  $('#progress span').textContent = '正在取消打包…';
  await call('cancel-export').catch(() => {});
};
let exportingCheck=false;
async function runHandoffExport() {
  if(busy || exportingCheck)return;
  exportingCheck=true;
  try {
    const result=await inspectHandoff();
    if(!result.main || result.missing.length){await refreshMissing();render();await showHandoffCheck();return;}

    if(['draft','needsChanges'].includes(result.main.status) && !await confirmReplace('主文件还未定稿',`当前状态为“${statusLabels[result.main.status]}”。确认要按此状态交付吗？`))return;
    busy=true;$('#progress').hidden=false;setProgress(0);$('#progress span').textContent='正在检查文件…';
    if ($('#cancel-export')) $('#cancel-export').disabled = false;
    render();
    const exported=await call('export',project);
    if(exported?.canceled){toast('已取消打包导出');}
    else if(exported){if(typeof showExportResult==='function')showExportResult(exported);exportedPath=exported.path;$('#reveal').hidden=false;if(typeof changedDiskMap!=='undefined')changedDiskMap.clear();if($('#toast').matches(':popover-open'))$('#toast').hidePopover();$('#toast').hidden=true;}
  }catch(error){toast(error.message,true);}
  finally{exportingCheck=false;busy=false;$('#progress').hidden=true;render();}
}
function showShareDialog(share) {
  const scope = share.localOnly ? '当前电脑未检测到局域网地址，链接仅可在本机打开。' : '同一局域网内的接收者可直接打开，无需安装 File Orbit。';
  openModal('只读提交链接', `<div class="share-result"><p>链接内容保持为生成时的文件快照，不包含编辑入口。</p><label class="field">成果链接<input id="share-url" readonly value="${esc(share.url)}" aria-label="只读成果链接"></label><div class="share-scope">${icon('link')}<span>${esc(scope)}<br>请保持本软件运行；停止分享或退出软件后，链接会失效。</span></div><p class="setting-note">共 ${share.count} 份材料。需要互联网公开访问时，可仍使用 ZIP 文件包，或另行部署成果页。</p></div>`, '<button class="secondary" id="stop-share">停止分享</button><button class="secondary" id="regenerate-share">重新生成</button><button class="secondary" id="copy-share">复制链接</button><button class="primary" id="open-share">打开成果页</button>');
  $('#copy-share').onclick = async () => { try { await call('copy-text', share.url); toast('只读链接已复制'); } catch (error) { toast(error.message, true); } };
  $('#open-share').onclick = async () => { try { await call('open-share', share.id); } catch (error) { toast(error.message, true); } };
  $('#stop-share').onclick = async () => {
    $('#stop-share').disabled = true;
    try { await call('stop-share', share.id); currentShare = null; $('#modal').close(); render(); toast('只读分享已停止，原链接已失效'); }
    catch (error) { $('#stop-share').disabled = false; toast(error.message, true); }
  };
  $('#regenerate-share').onclick = () => { $('#modal').close(); currentShare = null; runCreateShare(); };
}
async function runCreateShare() {
  if (busy) return;
  if (currentShare) { showShareDialog(currentShare); return; }
  try {
    const result = await inspectHandoff();
    if (!result.main || result.missing.length) { await refreshMissing(); render(); await showHandoffCheck(); return; }
    if (['draft','needsChanges'].includes(result.main.status) && !await confirmReplace('主文件还未定稿', `当前状态为“${statusLabels[result.main.status]}”。确认按此状态生成只读链接吗？`)) return;
    busy = true;
    $('#progress').hidden = false; setProgress(35); $('#progress span').textContent = '正在生成只读成果快照…';
    $('#cancel-export').hidden = true; render();
    currentShare = await call('create-share', project);
    setProgress(100);
    showShareDialog(currentShare);
  } catch (error) { toast(error.message, true); }
  finally { busy = false; $('#progress').hidden = true; $('#cancel-export').hidden = false; render(); }
}
$('#share-link').onclick = runCreateShare;
renderHandoff();
