// Operates on the user's real workspace; no sample files or automatic exports.
const actionTour = (() => {
  let active = false, index = 0, timer, seenDialog = false, lastTarget = null, previousFocus;
  const visible = selector => [...document.querySelectorAll(selector)].find(el => el.getClientRects().length);
  const currentFile = () => project.files.find(f => f.id === selected);
  const steps = [
    { title:'放入主文件', hint:'点击高亮处选择文件，也可以直接拖入。', target:()=>visible('#list-add-main, #list-edit-main, #main-drop'), done:()=>project.files.some(f=>f.relation==='main') },
    { title:'添加一份关联材料', hint:'点击“添加文件”，选择分类后放入材料。', target:()=>visible('#add-file'), done:()=>project.files.some(f=>f.relation!=='main') },
    { title:'写下这份文件的用途', hint:'在高亮输入框里写一句用途说明。', target:()=>visible('#file-note') || visible('#file-list'), done:()=>!!currentFile()?.note.trim(), prepare:selectFile },
    { title:'选择文件状态', hint:'按实际进度选择草稿、待修改或已定稿。', target:()=>visible('#file-status') || visible('#file-list'), done:()=>!!currentFile() && currentFile().status!=='unspecified', prepare:selectFile },
    { prepare:()=>showInspectorTab('delivery'), title:'为交付包命名', hint:'填写一个接收者容易识别的名称。', target:()=>visible('#project-title'), done:()=>!!project.title.trim() && project.title!=='未命名交付包' },
    { title:'检查交付材料', hint:'点击“交付检查”，查看结果后返回整理。', target:()=>visible('#check-handoff'), dialog:'交付完整性检查', done:()=>seenDialog },
    { title:'看看接收者会看到什么', hint:'打开预览，查看说明页后关闭预览。', target:()=>visible('#preview'), dialog:'接收者说明页预览', done:()=>seenDialog },
    { title:'准备好就可以导出了', hint:'点“导出文件包”自行选择保存位置，也可以结束引导后继续整理。', target:()=>visible('#export'), done:()=>true }
  ];
  const host = document.createElement('div'); host.id='action-tour'; host.hidden=true;
  host.innerHTML='<div class="tour-ring" aria-hidden="true"></div><section class="tour-card" role="region" aria-label="操作引导"><header><span id="tour-progress"></span><button id="tour-close" class="quiet" aria-label="结束引导">×</button></header><h2 id="tour-title"></h2><p id="tour-hint"></p><div id="tour-state" role="status" aria-live="polite"></div><footer><button id="guide-prev" class="quiet">上一步</button><button id="tour-pass" class="quiet">跳过此步</button><button id="guide-next" class="primary">继续</button></footer><button id="guide-skip" class="quiet">结束引导</button></section>';
  document.body.append(host);
  const card=host.querySelector('.tour-card'), ring=host.querySelector('.tour-ring');
  function selectFile() { showInspectorTab('file'); if(!currentFile() && project.files.length) focusFile(project.files[0].id); }
  function position(target) {
    const rect=target?.getBoundingClientRect();
    ring.hidden=!rect;
    if(rect) Object.assign(ring.style,{left:(rect.left-5)+'px',top:(rect.top-5)+'px',width:(rect.width+10)+'px',height:(rect.height+10)+'px'});
    const w=card.offsetWidth,h=card.offsetHeight, pad=16, gap=18;
    let x=innerWidth-w-pad,y=innerHeight-h-pad;
    if(rect) {
      const sideY=Math.max(pad,Math.min(rect.top,innerHeight-h-pad));
      const verticalX=Math.max(pad,Math.min(rect.left,innerWidth-w-pad));
      const candidates=[{x:rect.right+gap,y:sideY},{x:rect.left-w-gap,y:sideY},{x:verticalX,y:rect.bottom+gap},{x:verticalX,y:rect.top-h-gap}];
      const fit=candidates.find(p=>p.x>=pad && p.x+w<=innerWidth-pad && p.y>=pad && p.y+h<=innerHeight-pad);
      if(fit)({x,y}=fit);
      else { x=rect.left>innerWidth/2?pad:innerWidth-w-pad; y=rect.top>innerHeight/2?pad:innerHeight-h-pad; }
    }
    card.style.left=Math.max(pad,Math.min(x,innerWidth-w-pad))+'px';
    card.style.top=Math.max(pad,Math.min(y,innerHeight-h-pad))+'px';
  }
  function update() {
    if(!active)return;
    const step=steps[index], modal=document.querySelector('#modal');
    if(modal.open && step.dialog===document.querySelector('#modal-title').textContent)seenDialog=true;
    const suspended=modal.open || preferences.windowMode==='floating' || document.body.classList.contains('settings-open') || document.body.classList.contains('help-open');
    host.hidden=suspended;
    if(suspended)return;
    const target=step.target();
    if(target!==lastTarget) { target?.scrollIntoView({block:'nearest',inline:'nearest'});lastTarget=target; }
    const done=step.done();
    document.querySelector('#guide-next').disabled=!done;
    document.querySelector('#tour-state').textContent=index===steps.length-1?'随时可从右上角问号重新开始':done?'已完成，可以继续':'等待你完成操作';
    position(target);
  }
  function showStep(next) {
    index=next;seenDialog=false;lastTarget=null;
    steps[index].prepare?.();
    document.querySelector('#tour-title').textContent=steps[index].title;
    document.querySelector('#tour-hint').textContent=steps[index].hint;
    document.querySelector('#tour-progress').textContent=`动手试一遍 · ${index+1} / ${steps.length}`;
    document.querySelector('#guide-prev').hidden=index===0;
    document.querySelector('#tour-pass').hidden=index===steps.length-1;
    document.querySelector('#guide-next').textContent=index===steps.length-1?'完成引导':'继续';
    update();
  }
  async function stop() {
    active=false;clearInterval(timer);host.hidden=true;
    if(host.contains(document.activeElement)) (previousFocus?.isConnected?previousFocus:document.querySelector('#help'))?.focus();
    try {applyPreferences(await call('set-preferences',{onboardingSeen:true,onboardingVersion:guideVersionRequired}));}
    catch(error){toast(error.message,true);}
  }
  document.querySelector('#guide-next').onclick=()=>{if(!steps[index].done())return;index===steps.length-1?stop():showStep(index+1);};
  document.querySelector('#guide-prev').onclick=()=>showStep(Math.max(0,index-1));
  document.querySelector('#tour-pass').onclick=()=>showStep(Math.min(steps.length-1,index+1));
  document.querySelector('#guide-skip').onclick=stop;
  document.querySelector('#tour-close').onclick=stop;
  document.addEventListener('keydown',event=>{if(active && !host.hidden && event.key==='Escape'){event.preventDefault();stop();}});
  window.addEventListener('resize',update);
  new MutationObserver(update).observe(document.querySelector('#modal'),{attributes:true,attributeFilter:['open']});
  document.addEventListener('scroll',()=>{if(active&&!host.hidden)position(steps[index].target());},true);
  return {async start(){
    if(busy)return;
    if(typeof closeHelpCenter==='function')closeHelpCenter();
    clearInterval(timer);previousFocus=document.activeElement;
    if(document.querySelector('#modal').open)document.querySelector('#modal').close();
    if(document.body.classList.contains('settings-open'))await leaveSettings('workspace');
    if(preferences.windowMode!=='workspace')await enterWorkspace();
    if(typeof syncWorkspaceView==='function'){wheelCollapsed=false;syncWorkspaceView();}
    active=true;host.hidden=false;showStep(0);timer=setInterval(update,150);
    document.querySelector('#tour-close').focus();
  }};
})();
function openHelpGuide(invite=false){
 if(!invite){document.querySelector('#guide-invite')?.remove();actionTour.start().catch(error=>toast(error.message,true));return;}
 if(document.querySelector('#guide-invite'))return;
 const card=document.createElement('section');card.id='guide-invite';card.setAttribute('aria-label','开始使用');
 card.innerHTML='<strong>一起整理第一份交付包</strong><div><button id="guide-invite-later" class="quiet">自己探索</button><button id="guide-invite-start" class="primary">带我操作</button></div>';
 document.querySelector('.main').prepend(card);
 card.querySelector('#guide-invite-start').onclick=()=>openHelpGuide();
 card.querySelector('#guide-invite-later').onclick=async()=>{card.remove();try{applyPreferences(await call('set-preferences',{onboardingSeen:true,onboardingVersion:guideVersionRequired}));}catch(error){toast(error.message,true);}};
}
